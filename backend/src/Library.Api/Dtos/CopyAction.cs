namespace Library.Api.Dtos;

// What the scan page offers for a copy; the backend decides so the rule lives in one place.
public enum CopyAction
{
    None,
    Borrow,
    Return,
}
