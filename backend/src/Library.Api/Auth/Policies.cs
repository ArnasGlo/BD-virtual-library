namespace Library.Api.Auth;

public static class Policies
{
    public const string Admin = "Admin";

    // Staff work (return confirmation, mismatches): librarians and admins.
    public const string Librarian = "Librarian";
}
