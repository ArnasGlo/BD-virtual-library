namespace Library.Api.Services;

public enum ErrorKind
{
    NotFound,

    // The request breaks a rule that the attributes on the request class cannot express (e.g. an uploaded file).
    Invalid,
    Conflict,

    // An outside service (Google Books) failed; trying again later may work.
    Unavailable,
}

// MessageKey is a key from MessageKeys, not text, so the frontend can show it in Lithuanian or English.
public record ServiceError(ErrorKind Kind, string MessageKey);

public readonly record struct Result(ServiceError? Error)
{
    public static Result Success => default;

    public static implicit operator Result(ServiceError error) => new(error);
}

public readonly record struct Result<T>(T? Value, ServiceError? Error)
{
    public static implicit operator Result<T>(T value) => new(value, null);

    public static implicit operator Result<T>(ServiceError error) => new(default, error);
}
