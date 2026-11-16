namespace Library.Api.Data;

public static class Collations
{
    // ICU collation built into Postgres: Š sorts after S, Ž after Z, as Lithuanian readers expect.
    public const string Lithuanian = "lt-x-icu";
}
