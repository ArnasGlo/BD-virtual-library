namespace Library.Api.Services;

// User-facing error messages, translated in the frontend (milestone 11).
public static class MessageKeys
{
    public const string UserNotFound = "users.notFound";
    public const string CannotChangeOwnRole = "users.cannotChangeOwnRole";
    public const string BookNotFound = "books.notFound";
    public const string BookInUse = "books.inUse";
    public const string IsbnTaken = "books.isbnTaken";
    public const string CoverRequired = "books.coverRequired";
    public const string CoverInvalid = "books.coverInvalid";
    public const string CoverNotFound = "books.coverNotFound";
    public const string CategoryNotFound = "categories.notFound";
    public const string CategoryNameTaken = "categories.nameTaken";
    public const string CategoryInUse = "categories.inUse";
    public const string BranchNotFound = "branches.notFound";
    public const string NoFreeCopy = "reservations.noFreeCopy";
    public const string CopyTaken = "reservations.copyTaken";
    public const string ReservationNotFound = "reservations.notFound";
    public const string ReservationNotActive = "reservations.notActive";
    public const string QueueCopyAvailable = "queue.copyAvailable";
    public const string QueueNotHeldAtBranch = "queue.notHeldAtBranch";
    public const string QueueEntryNotFound = "queue.notFound";
    public const string HoldsOverdue = "holds.overdue";
    public const string TitleAlreadyHeld = "holds.titleAlreadyHeld";
    public const string HoldLimitReached = "holds.limitReached";
    public const string CopyNotFound = "copies.notFound";
    public const string CopyInUse = "copies.inUse";
    public const string CopyNotLost = "copies.notLost";
    public const string CopyNotAvailable = "loans.copyNotAvailable";
    public const string OtherCopyReserved = "loans.otherCopyReserved";
    public const string LoanCopyTaken = "loans.copyTaken";
    public const string NotYourLoan = "loans.notYourLoan";
    public const string AlreadyReturned = "loans.alreadyReturned";
    public const string LoanNotFound = "loans.notFound";
    public const string LoanNotActive = "loans.notActive";
    public const string LoanOverdue = "loans.overdue";
    public const string ExtensionLimit = "loans.extensionLimit";
    public const string QueueWaiting = "loans.queueWaiting";
    public const string NotReturnPending = "loans.notReturnPending";
    public const string NotMismatch = "loans.notMismatch";
    public const string LoanNotOverdue = "loans.notOverdue";
    public const string WishlistItemNotFound = "wishlist.notFound";
    public const string WishlistItemInUse = "wishlist.inUse";
    public const string WishlistStatusNotAllowed = "wishlist.statusNotAllowed";
    public const string IsbnNotFound = "books.isbnNotFound";
    public const string GoogleBooksUnavailable = "books.lookupUnavailable";
    public const string VotingRoundClosed = "voting.roundClosed";
    public const string VotingItemNotOpen = "voting.itemNotOpen";
    public const string SuggestionNotFound = "suggestions.notFound";
    public const string SuggestionAlreadyReviewed = "suggestions.alreadyReviewed";
}
