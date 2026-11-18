namespace Library.Api.Services;

public static class PickupDeadline
{
    //Deadline after pickup is X working days after reservation.
    public static DateTimeOffset Calculate(DateTimeOffset reservedAt, TimeZoneInfo zone, int workingDays)
    {
        //Count days in Vilnius, not UTC. TimeZoneInfo.ConvertTime(reservedAt, zone) gives you the local date.
        var localDate = TimeZoneInfo.ConvertTime(reservedAt, zone).Date;

        //Add workingDays to localDate, skipping weekends
        var daysAdded = 0;
        while (daysAdded < workingDays)
        {
            localDate = localDate.AddDays(1);
            if (localDate.DayOfWeek != DayOfWeek.Saturday && localDate.DayOfWeek != DayOfWeek.Sunday)
            {
                daysAdded++;
            }
        }

        var deadline = localDate.AddDays(1);
        var offset = zone.GetUtcOffset(deadline); //because in summer, Vilnius is UTC+3, but in winter it's UTC+2, so we need to get the correct offset for the deadline date.

        return new DateTimeOffset(deadline, offset).ToUniversalTime(); //return the deadline in the correct offset

    }


}
