"""Small GPT-SoVITS client used by the game's optional voice layer."""

from __future__ import annotations

import hashlib
import json
import os
import ipaddress
import socket
import struct
from pathlib import Path
from urllib.parse import urlsplit
import wave
from io import BytesIO
from collections.abc import Iterator
from threading import Lock
from contextlib import contextmanager, nullcontext
from uuid import uuid4

import httpx

from backend.app.core.voice_config import VoiceDiagnostic, VoiceSettings, validate_api_url


class VoiceUnavailableError(RuntimeError):
    """The configured TTS service cannot produce audio for this request."""


_CACHE_LOCKS: dict[Path, tuple[Lock, int]] = {}
_CACHE_LOCKS_GUARD = Lock()
_LOCAL_INFERENCE_LOCK = Lock()


@contextmanager
def _cache_lock(cache_path: Path) -> Iterator[None]:
    """Serialize identical text requests while allowing different texts to overlap."""
    with _CACHE_LOCKS_GUARD:
        lock, users = _CACHE_LOCKS.get(cache_path, (Lock(), 0))
        _CACHE_LOCKS[cache_path] = (lock, users + 1)
    try:
        with lock:
            yield
    finally:
        with _CACHE_LOCKS_GUARD:
            current_lock, users = _CACHE_LOCKS[cache_path]
            if users == 1:
                _CACHE_LOCKS.pop(cache_path, None)
            else:
                _CACHE_LOCKS[cache_path] = (current_lock, users - 1)


def _as_bool(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "on"}


def voice_enabled() -> bool:
    try:
        return VoiceSettings.from_env().enabled
    except ValueError as exc:
        raise VoiceUnavailableError("voice endpoint configuration is invalid") from exc


def _validate_api_url(value: str) -> str:
    try:
        return validate_api_url(value, mode="local")
    except ValueError as exc:
        raise VoiceUnavailableError("the local GPT-SoVITS endpoint is invalid") from exc


def _api_ready(api_url: str) -> bool:
    parsed = urlsplit(api_url)
    try:
        settings = VoiceSettings.from_env()
        text_only = settings.remote_text_only
        path = "/readyz" if text_only else "/openapi.json"
        _guard_remote_endpoint(api_url)
        response = httpx.get(
            f"{parsed.scheme}://{parsed.netloc}{path}",
            headers=_upstream_headers(),
            timeout=5 if text_only else 1,
            follow_redirects=False,
            trust_env=False,
        )
        if response.status_code != 200:
            return False
        schema = response.json()
        if text_only:
            return isinstance(schema, dict) and schema.get("status") == "ready"
        paths = schema.get("paths") if isinstance(schema, dict) else None
        endpoint = paths.get("/tts") if isinstance(paths, dict) else None
        return isinstance(endpoint, dict) and isinstance(endpoint.get("post"), dict)
    except (httpx.HTTPError, ValueError, VoiceUnavailableError):
        return False


def _upstream_headers() -> dict[str, str]:
    """Return server-only credentials for the independent remote TTS host."""
    try:
        settings = VoiceSettings.from_env()
    except ValueError as exc:
        raise VoiceUnavailableError("voice endpoint configuration is invalid") from exc
    if settings.mode != "remote":
        return {}
    token = os.getenv("WANDERER_TTS_API_TOKEN", "").strip()
    if not token:
        raise VoiceUnavailableError("remote TTS service credentials are not configured")
    if settings.remote_text_only:
        # Identify the game backend so the Studio gateway does not route
        # these app-authenticated requests like ModelScope SDK requests.
        return {"X-Voice-Service-Key": token, "User-Agent": "Wanderer-Game/0.2"}
    return {"Authorization": f"Bearer {token}"}


def _guard_remote_endpoint(api_url: str) -> None:
    """Reject DNS answers that can reach local infrastructure before remote I/O."""
    settings = VoiceSettings.from_env()
    if settings.mode != "remote":
        return
    parsed = urlsplit(api_url)
    if not parsed.hostname:
        raise VoiceUnavailableError("the remote TTS service is unavailable")
    try:
        records = socket.getaddrinfo(parsed.hostname, parsed.port or 443, type=socket.SOCK_STREAM)
    except OSError:
        raise VoiceUnavailableError("the remote TTS service is unavailable") from None
    addresses = {str(record[4][0]).split("%", 1)[0] for record in records if record and record[4]}
    if not addresses:
        raise VoiceUnavailableError("the remote TTS service is unavailable")
    try:
        if any(not ipaddress.ip_address(value).is_global for value in addresses):
            raise VoiceUnavailableError("the remote TTS service is unavailable")
    except ValueError:
        raise VoiceUnavailableError("the remote TTS service is unavailable") from None


def voice_status() -> dict[str, object]:
    try:
        settings = VoiceSettings.from_env()
    except ValueError:
        diagnostic = VoiceDiagnostic("TTS_API_INVALID", "语音服务地址无效。", ("WANDERER_TTS_API_URL",), "api_url", "本机使用 loopback HTTP 地址；远程部署使用不含凭据的 HTTPS /tts 地址。")
        return {"enabled": False, "configured": False, "mode": "unconfigured", "diagnostics": [diagnostic.to_dict()], "compatibility_voice_available": True}
    diagnostics = settings.diagnostics()
    if settings.enabled and not diagnostics and not settings.remote_text_only:
        try:
            _text_split_method()
        except VoiceUnavailableError:
            diagnostics.append(VoiceDiagnostic(
                "TTS_TEXT_SPLIT_METHOD_INVALID", "语音分句方式无效。", ("WANDERER_TTS_TEXT_SPLIT_METHOD",),
                "text_split_method", "填写 cut0 至 cut5，或留空使用 cut5。",
            ))
        for name in ("WANDERER_TTS_AUX_REFERENCES", "WANDERER_TTS_SHORT_QUESTION_AUX_REFERENCES"):
            try:
                _aux_reference_paths(settings, name)
            except VoiceUnavailableError:
                diagnostics.append(VoiceDiagnostic(
                    "TTS_AUX_REFERENCES_INVALID", "语音辅助参考配置无效。", (name,),
                    "auxiliary_reference_audio", "填写 JSON 路径数组，并检查语音服务可读取这些文件。",
                ))
    configured = settings.enabled and not diagnostics
    ready = configured and _api_ready(settings.api_url)
    if configured and not ready:
        diagnostics.append(VoiceDiagnostic("TTS_API_UNREACHABLE", "语音服务尚未就绪。", ("WANDERER_TTS_API_URL",), "api_readiness", "启动对应语音服务并检查 WANDERER_TTS_API_URL。"))
    return {
        "enabled": ready, "configured": configured, "mode": settings.mode,
        "diagnostics": [item.to_dict() for item in diagnostics],
        "compatibility_voice_available": True,
        **({"synthesis_timeout_seconds": min(_timeout(), 235.0)} if configured and settings.remote_text_only else {}),
    }


def _api_url() -> str:
    try:
        return VoiceSettings.from_env().api_url
    except ValueError as exc:
        raise VoiceUnavailableError("voice endpoint configuration is invalid") from exc


def _reference_audio() -> str:
    settings = VoiceSettings.from_env()
    if settings.mode == "remote":
        if not os.getenv("WANDERER_TTS_REFERENCE_AUDIO", "").strip() or not settings.prompt_text:
            raise VoiceUnavailableError("remote voice settings are incomplete")
        # This path belongs to the independently deployed TTS host. Preserve
        # its syntax and never probe it on the web host's filesystem.
        return os.getenv("WANDERER_TTS_REFERENCE_AUDIO", "").strip()
    path = settings.reference_audio
    return str(path) if path is not None else ""


def _timeout() -> float:
    try:
        return max(1.0, float(os.getenv("WANDERER_TTS_TIMEOUT", "120")))
    except ValueError:
        return 120.0


def _float_setting(name: str, default: float, minimum: float, maximum: float) -> float:
    try:
        value = float(os.getenv(name, str(default)))
    except ValueError:
        return default
    return min(maximum, max(minimum, value))


def _int_setting(name: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
    except ValueError:
        return default
    return min(maximum, max(minimum, value))


def _aux_reference_paths(settings: VoiceSettings, name: str) -> list[str] | None:
    value = os.getenv(name, "").strip()
    if not value:
        return None
    try:
        paths = json.loads(value)
    except ValueError:
        raise VoiceUnavailableError("invalid auxiliary voice references") from None
    if not isinstance(paths, list) or any(not isinstance(item, str) or not item.strip() for item in paths):
        raise VoiceUnavailableError("invalid auxiliary voice references")
    if settings.mode == "remote":
        return paths
    resolved = []
    for item in paths:
        path = Path(item).expanduser()
        if settings.root is not None and not path.is_absolute():
            path = settings.root / path
        try:
            available = path.is_file()
        except (OSError, ValueError):
            available = False
        if not available:
            raise VoiceUnavailableError("an auxiliary voice reference is missing or inaccessible")
        resolved.append(str(path))
    return resolved


def _is_short_question(text: str) -> bool:
    maximum = _int_setting("WANDERER_TTS_SHORT_QUESTION_MAX_CHARS", 0, 0, 100)
    sentence = text.rstrip()
    return (
        maximum > 0
        and sentence.endswith(("?", "？"))
        and not any(mark in sentence[:-1] for mark in "。！？.!?\n\r")
        and 0 < sum(char.isalnum() for char in sentence) <= maximum
    )


def _tts_parameters(*, short_question: bool = False) -> dict[str, object]:
    prefix = "WANDERER_TTS_SHORT_QUESTION_"
    top_k = _int_setting("WANDERER_TTS_TOP_K", 5, 1, 100)
    temperature = _float_setting("WANDERER_TTS_TEMPERATURE", 0.7, 0.0, 1.0)
    speed = _float_setting("WANDERER_TTS_SPEED_FACTOR", 0.9, 0.6, 1.65)
    seed = _int_setting("WANDERER_TTS_SEED", 1234, -1, 2**32 - 1)
    if short_question:
        top_k = _int_setting(prefix + "TOP_K", top_k, 1, 100)
        temperature = _float_setting(prefix + "TEMPERATURE", temperature, 0.0, 1.0)
        speed = _float_setting(prefix + "SPEED_FACTOR", speed, 0.6, 1.65)
        seed = _int_setting(prefix + "SEED", seed, -1, 2**32 - 1)
    return {
        "top_k": top_k,
        "top_p": _float_setting("WANDERER_TTS_TOP_P", 0.8, 0.0, 1.0),
        "temperature": temperature,
        "speed_factor": speed,
        "seed": seed,
        "parallel_infer": _as_bool(os.getenv("WANDERER_TTS_PARALLEL_INFER", "false")),
    }


def _cache_path(text: str, *, payload: dict[str, object] | None = None) -> Path:
    cache_dir = Path(os.getenv("WANDERER_TTS_CACHE_DIR", "").strip() or "data/voice-cache")
    settings = VoiceSettings.from_env()
    request = _tts_payload(text) if payload is None else payload
    recipe = {key: value for key, value in request.items() if key != "streaming_mode"}
    fingerprint = hashlib.sha256(
        "\0".join((
            "v4",
            settings.mode,
            settings.api_url,
            str(settings.gpt_weights) if settings.gpt_weights else "",
            str(settings.sovits_weights) if settings.sovits_weights else "",
            json.dumps(recipe, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        )).encode("utf-8")
    ).hexdigest()
    return cache_dir / f"{fingerprint}.wav"


def _text_split_method() -> str:
    method = os.getenv("WANDERER_TTS_TEXT_SPLIT_METHOD", "").strip() or "cut5"
    if method not in {"cut0", "cut1", "cut2", "cut3", "cut4", "cut5"}:
        raise VoiceUnavailableError("invalid voice text split method")
    return method


def _tts_payload(text: str, *, streaming_mode: int | bool = False) -> dict[str, object]:
    settings = VoiceSettings.from_env()
    if settings.remote_text_only:
        return {"text": text}
    short_question = _is_short_question(text)
    aux_paths = None
    if short_question:
        aux_paths = _aux_reference_paths(settings, "WANDERER_TTS_SHORT_QUESTION_AUX_REFERENCES")
    if aux_paths is None:
        aux_paths = _aux_reference_paths(settings, "WANDERER_TTS_AUX_REFERENCES")
    payload = {
        "text": text,
        "text_lang": "zh",
        "ref_audio_path": _reference_audio(),
        "prompt_lang": "zh",
        "prompt_text": settings.prompt_text,
        "text_split_method": _text_split_method(),
        "batch_size": 1,
        "media_type": "wav",
        "streaming_mode": streaming_mode,
        "repetition_penalty": 1.35,
        **_tts_parameters(short_question=short_question),
    }
    if aux_paths is not None:
        payload["aux_ref_audio_paths"] = aux_paths
    if _as_bool(os.getenv("WANDERER_TTS_WHOLE_UTTERANCE")):
        # Match the full-text preprocessing and batch settings of offline inference.
        payload["streaming_mode"] = False
        payload["split_bucket"] = False
    return payload


def _inference_guard(settings: VoiceSettings):
    # The local pipeline shares its reference cache and RNG across streams.
    # Keep requests from switching auxiliary references during another synthesis.
    if settings.mode == "local" and any(os.getenv(name, "").strip() for name in (
        "WANDERER_TTS_AUX_REFERENCES", "WANDERER_TTS_SHORT_QUESTION_AUX_REFERENCES",
    )):
        return _LOCAL_INFERENCE_LOCK
    return nullcontext()


def _wav_chunks(chunks: Iterator[bytes]) -> Iterator[bytes]:
    """Validate GPT-SoVITS' standard PCM header before exposing any bytes.

    Buffer only the 44-byte header, including across arbitrary HTTP fragments.
    Zero-length mode-1 WAV headers are valid; PCM can follow immediately.
    Reject metadata/extended headers rather than forwarding untrusted content.
    """
    header = bytearray()
    for chunk in chunks:
        needed = 44 - len(header)
        header.extend(chunk[:needed])
        if len(header) < 44:
            continue
        riff, size, kind, fmt, fmt_size, encoding, channels, rate, byte_rate, align, bits, data, data_size = struct.unpack(
            "<4sI4s4sIHHIIHH4sI", header
        )
        if (
            (riff, kind, fmt, data) != (b"RIFF", b"WAVE", b"fmt ", b"data")
            or fmt_size != 16 or encoding != 1 or channels not in {1, 2}
            or bits not in {8, 16, 24, 32} or not 1 <= rate <= 384000
            or align != channels * (bits // 8) or byte_rate != rate * align
            or data_size % align or size != 36 + data_size
        ):
            raise VoiceUnavailableError("the TTS service returned invalid audio")
        yield bytes(header) + chunk[needed:]
        yield from chunks
        return
    raise VoiceUnavailableError("the TTS service returned incomplete audio")


def _validate_wav(audio: bytes) -> None:
    try:
        with wave.open(BytesIO(audio), "rb") as sample:
            if sample.getcomptype() != "NONE":
                raise VoiceUnavailableError("the local TTS service returned invalid audio")
            frame_count = sample.getnframes()
            frames = sample.readframes(frame_count)
            sample_width = sample.getsampwidth()
            if sample_width not in {1, 2, 3, 4}:
                raise VoiceUnavailableError("the local TTS service returned unsupported audio")
            # GPT-SoVITS' streaming WAV response sends a zero-length RIFF
            # header first and appends raw PCM fragments afterwards. The wave
            # module quite correctly reports zero frames from that header, so
            # inspect the bytes after the standard 44-byte header before
            # rejecting an otherwise valid completed stream.
            if frame_count <= 0 and len(audio) > 44 and audio[:4] == b"RIFF" and audio[8:12] == b"WAVE":
                frames = audio[44:]
            if not frames:
                raise VoiceUnavailableError("the local TTS service returned empty audio")
            midpoint = 128 if sample_width == 1 else 0
            if not any(value != midpoint for value in frames):
                raise VoiceUnavailableError("the local TTS service returned silent audio")
    except (wave.Error, EOFError) as exc:
        raise VoiceUnavailableError("the local TTS service returned invalid audio") from exc


def synthesize_voice(text: str) -> bytes:
    """Synthesize one Chinese line and cache it by text and voice settings."""
    if not voice_enabled():
        raise VoiceUnavailableError("voice is disabled")
    settings = VoiceSettings.from_env()
    if settings.mode == "remote":
        _guard_remote_endpoint(settings.api_url)
    else:
        reference_audio = _reference_audio()
        if not reference_audio or not Path(reference_audio).is_file():
            raise VoiceUnavailableError("voice reference audio is not configured")

    payload = _tts_payload(text)
    cache_path = _cache_path(text, payload=payload)
    with _cache_lock(cache_path):
        if cache_path.is_file():
            return cache_path.read_bytes()

        try:
            with _inference_guard(settings):
                response = httpx.post(
                    _api_url(),
                    json=payload,
                    headers=_upstream_headers(),
                    timeout=_timeout(),
                    follow_redirects=False,
                    trust_env=False,
                )
            response.raise_for_status()
        except (httpx.HTTPError, VoiceUnavailableError):
            raise VoiceUnavailableError("the TTS service did not respond") from None

        audio = response.content
        if not audio:
            raise VoiceUnavailableError("the local TTS service returned empty audio")
        if response.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "audio/wav":
            raise VoiceUnavailableError("the local TTS service returned an unexpected audio format")
        _validate_wav(audio)
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        temporary = cache_path.with_name(f".{cache_path.name}.{uuid4().hex}.tmp")
        temporary.write_bytes(audio)
        temporary.replace(cache_path)
        return audio


def stream_voice(text: str) -> Iterator[bytes]:
    """Forward WAV bytes as the configured GPT-SoVITS inference mode returns them.

    Mode 1 yields completed fragments. Whole-utterance inference returns its WAV
    after processing all the text in this request. The temporary file is promoted
    to the cache only after the WAV has been validated.
    """
    if not voice_enabled():
        raise VoiceUnavailableError("voice is disabled")
    settings = VoiceSettings.from_env()
    if settings.mode == "remote":
        _guard_remote_endpoint(settings.api_url)
    else:
        reference_audio = _reference_audio()
        if not reference_audio or not Path(reference_audio).is_file():
            raise VoiceUnavailableError("voice reference audio is not configured")

    payload = _tts_payload(text, streaming_mode=1)
    cache_path = _cache_path(text, payload=payload)
    if cache_path.is_file():
        return _wav_chunks(iter((cache_path.read_bytes(),)))

    def generate() -> Iterator[bytes]:
        # Each producer gets its own staging file.  The in-process cache lock
        # deduplicates requests in this worker; a unique path also keeps
        # separate workers from truncating or deleting one another's stream.
        temporary = cache_path.with_name(f".{cache_path.name}.{uuid4().hex}.stream.tmp")
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with _cache_lock(cache_path):
                if cache_path.is_file():
                    yield from _wav_chunks(iter((cache_path.read_bytes(),)))
                    return
                with _inference_guard(settings), httpx.stream(
                    "POST",
                    _api_url(),
                    json=payload,
                    headers=_upstream_headers(),
                    timeout=_timeout(),
                    follow_redirects=False,
                    trust_env=False,
                ) as response:
                    response.raise_for_status()
                    content_type = response.headers.get("content-type", "").split(";", 1)[0].strip().lower()
                    if content_type != "audio/wav":
                        raise VoiceUnavailableError("the local TTS service returned an unexpected audio format")
                    with temporary.open("wb") as output:
                        for chunk in _wav_chunks(response.iter_bytes()):
                            if chunk:
                                output.write(chunk)
                                yield chunk
                audio = temporary.read_bytes()
                if not audio:
                    raise VoiceUnavailableError("the local TTS service returned empty audio")
                _validate_wav(audio)
                temporary.replace(cache_path)
        except VoiceUnavailableError:
            temporary.unlink(missing_ok=True)
            raise
        except httpx.HTTPError:
            temporary.unlink(missing_ok=True)
            raise VoiceUnavailableError("the TTS service did not respond") from None
        except BaseException:
            temporary.unlink(missing_ok=True)
            raise

    return generate()
