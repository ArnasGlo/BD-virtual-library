using System.Security.Cryptography;

namespace Library.Api.Services;

public static class CopyCode
{
    // No 0/O or 1/I, so a code read off a damaged label can still be typed in.
    public const string Alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    // 16 characters from 32 = 80 random bits: guessing a valid code is hopeless.
    public const int Length = 16;

    public static string NewCode() => RandomNumberGenerator.GetString(Alphabet, Length);

    // The label prints the code in groups of 4 and people type it in lower case, so "k7qx-2abc" must still match.
    public static string Normalize(string code) =>
        string.Concat(code.Where(c => !char.IsWhiteSpace(c) && c != '-')).ToUpperInvariant();
}
