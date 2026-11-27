namespace Library.Api.Dtos;

public static class IsbnFormat
{
    // ISBN-10 or ISBN-13 without hyphens or spaces (the form strips them). The format only; no checksum.
    public const string Pattern = @"^(\d{9}[\dX]|\d{13})$";
}
