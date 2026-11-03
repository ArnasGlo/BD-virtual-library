namespace Library.Api.Services;

public enum ErrorKind
{
    NotFound,
    Conflict,
}

// MessageKey is a key from MessageKeys, not text, so the frontend can show it in Lithuanian or English.
public record ServiceError(ErrorKind Kind, string MessageKey);

public readonly record struct Result(ServiceError? Error)
{
    public static Result Success => default;

    public static implicit operator Result(ServiceError error) => new(error);
}
