namespace Library.Api.Services;

public static class WishlistCover
{
    // Served by WishlistController. The cover changes only when the ISBN does, so the ISBN in the link lets
    // browsers cache it for long and still fetch the new one after an edit.
    public static string? Url(int itemId, string? isbn, bool hasCover) =>
        hasCover ? $"/api/wishlist/{itemId}/cover?v={isbn}" : null;
}
