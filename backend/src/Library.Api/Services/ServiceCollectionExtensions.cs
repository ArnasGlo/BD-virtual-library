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
        services.AddScoped<ICopyAdminService, CopyAdminService>();
        services.AddScoped<HoldRules>();
        services.AddScoped<IReservationService, ReservationService>();
        services.AddScoped<ILoanService, LoanService>();
        services.AddScoped<IVotingService, VotingService>();
        services.AddScoped<IWishlistService, WishlistService>();
        services.AddScoped<ISuggestionService, SuggestionService>();
        services.AddScoped<IDashboardService, DashboardService>();

        services.AddOptions<GoogleBooksOptions>().BindConfiguration(GoogleBooksOptions.SectionName);
        services.AddHttpClient<IGoogleBooksClient, GoogleBooksClient>(http =>
            {
                http.BaseAddress = new Uri(GoogleBooksClient.BaseAddress);
                // Staff wait for the lookup and for saving with a cover, so a slow Google must not hang the form.
                http.Timeout = TimeSpan.FromSeconds(10);
            })
            // Covers come straight from Google's image hosts; a redirect could lead anywhere, so none are followed.
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false });
        services.AddHostedService<ReservationSweepJob>();
        services.AddHostedService<VotingRoundJob>();
        return services;
    }
}
