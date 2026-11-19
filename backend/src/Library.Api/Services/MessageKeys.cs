namespace Library.Api.Services;

// User-facing error messages, translated in the frontend (milestone 11).
public static class MessageKeys
{
    public const string UserNotFound = "users.notFound";
    public const string CannotChangeOwnRole = "users.cannotChangeOwnRole";
    public const string BookNotFound = "books.notFound";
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
}
