using Library.Api.Jobs;

namespace Library.Api.Services;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        services.AddOptions<LibraryOptions>()
            .BindConfiguration(LibraryOptions.SectionName)
            .ValidateDataAnnotations()
            .Validate(o => TimeZoneInfo.TryFindSystemTimeZoneById(o.TimeZone, out _), "Library:TimeZone is not a known time zone id.")
            .ValidateOnStart();

        services.AddScoped<IUserService, UserService>();
        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<IBranchService, BranchService>();
        services.AddScoped<IBookService, BookService>();
        services.AddScoped<IBookAdminService, BookAdminService>();
        services.AddScoped<HoldRules>();
        services.AddScoped<IReservationService, ReservationService>();
        services.AddScoped<ILoanService, LoanService>();
        services.AddScoped<IVotingService, VotingService>();
        services.AddHostedService<ReservationSweepJob>();
        services.AddHostedService<VotingRoundJob>();
        return services;
    }
}
