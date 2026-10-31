using System.Security.Cryptography;

namespace Library.Api.Services;

public static class CopyCodeGenerator
{
    // No 0/O or 1/I, so a code read off a damaged label can still be typed in.
    public const string Alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    // 16 characters from 32 = 80 random bits: guessing a valid code is hopeless.
    private const int Length = 16;

    public static string NewCode() => RandomNumberGenerator.GetString(Alphabet, Length);
}
