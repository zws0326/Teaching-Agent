"""Read only the local user's encrypted credential. No HTTP credential endpoint."""

import ctypes
import os
from pathlib import Path


def _unprotect(ciphertext):
    from ctypes import wintypes

    class Blob(ctypes.Structure):
        _fields_ = [("length", wintypes.DWORD), ("data", ctypes.c_void_p)]

    source = ctypes.create_string_buffer(ciphertext)
    encrypted = Blob(len(ciphertext), ctypes.addressof(source))
    plain = Blob()
    crypt = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    unprotect = crypt.CryptUnprotectData
    unprotect.argtypes = [
        ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p,
        ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(Blob),
    ]
    unprotect.restype = wintypes.BOOL
    kernel.LocalFree.argtypes = [ctypes.c_void_p]
    kernel.LocalFree.restype = ctypes.c_void_p
    if not unprotect(ctypes.byref(encrypted), None, None, None, None, 1, ctypes.byref(plain)):
        return ""
    try:
        return ctypes.string_at(plain.data, plain.length).decode("utf-8").strip()
    finally:
        ctypes.memset(plain.data, 0, plain.length)
        kernel.LocalFree(plain.data)


def saved_path():
    base = os.environ.get("LOCALAPPDATA")
    if base and os.name == "nt":
        return Path(base) / "Teaching Agent" / "deepseek.bin"
    return None


def read_saved():
    path = saved_path()
    if path:
        try:
            return _unprotect(path.read_bytes())
        except (OSError, UnicodeError):
            pass
    return ""


def deepseek_key():
    if os.environ.get("TEACHING_AGENT_BUNDLED"):
        return read_saved()
    return os.environ.get("DEEPSEEK_API_KEY", "").strip() or read_saved()
