namespace Library.Api.Services;

public static class SearchPattern
{
    // For ILike: the user's % and _ are matched literally instead of as wildcards.
    public static string Contains(string term) =>
        $"%{term.Replace(@"\", @"\\").Replace("%", @"\%").Replace("_", @"\_")}%";
}
