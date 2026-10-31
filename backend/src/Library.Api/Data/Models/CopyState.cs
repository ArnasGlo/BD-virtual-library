namespace Library.Api.Data.Models;

public enum CopyState
{
    Available,
    Reserved,
    Borrowed,
    Overdue,
    ReturnPending,
    Lost,
}
