using Library.Api.Services;

namespace Library.Api.Tests;

public class PickupDeadlineTests
{
    private static readonly TimeZoneInfo _vilnius = TimeZoneInfo.FindSystemTimeZoneById("Europe/Vilnius");

    [Fact]
    public void Calculate_ReservedOnMonday_EndsAtTheEndOfWednesday()
    {
        // Tue and Wed are the two working days after Monday; Vilnius is UTC+2 in November.
        var reservedAt = new DateTimeOffset(2026, 11, 16, 10, 0, 0, TimeSpan.FromHours(2));

        var deadline = PickupDeadline.Calculate(reservedAt, _vilnius, workingDays: 2);

        Assert.Equal(new DateTimeOffset(2026, 11, 19, 0, 0, 0, TimeSpan.FromHours(2)), deadline);
    }

    [Theory]
    [InlineData(20)] // Friday
    [InlineData(21)] // Saturday
    [InlineData(22)] // Sunday
    public void Calculate_ReservedOnFridayOrWeekend_SkipsTheWeekendAndEndsAtTheEndOfTuesday(int day)
    {
        var reservedAt = new DateTimeOffset(2026, 11, day, 10, 0, 0, TimeSpan.FromHours(2));

        var deadline = PickupDeadline.Calculate(reservedAt, _vilnius, workingDays: 2);

        Assert.Equal(new DateTimeOffset(2026, 11, 25, 0, 0, 0, TimeSpan.FromHours(2)), deadline);
    }

    [Fact]
    public void Calculate_CountsFromTheVilniusDate_NotTheUtcDate()
    {
        // Monday 22:30 UTC is already Tuesday 00:30 in Vilnius, so Wed and Thu are the two working days.
        var reservedAt = new DateTimeOffset(2026, 11, 16, 22, 30, 0, TimeSpan.Zero);

        var deadline = PickupDeadline.Calculate(reservedAt, _vilnius, workingDays: 2);

        Assert.Equal(new DateTimeOffset(2026, 11, 20, 0, 0, 0, TimeSpan.FromHours(2)), deadline);
    }

    [Fact]
    public void Calculate_AcrossTheSummerTimeSwitch_UsesTheOffsetOfTheDeadlineDay()
    {
        // Reserved Friday at UTC+2; clocks move to UTC+3 on Sunday 2027-03-28, so Wednesday midnight is +3.
        var reservedAt = new DateTimeOffset(2027, 3, 26, 10, 0, 0, TimeSpan.FromHours(2));

        var deadline = PickupDeadline.Calculate(reservedAt, _vilnius, workingDays: 2);

        Assert.Equal(new DateTimeOffset(2027, 3, 31, 0, 0, 0, TimeSpan.FromHours(3)), deadline);
    }
}
