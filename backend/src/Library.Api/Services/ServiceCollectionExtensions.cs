using Library.Api.Jobs;

namespace Library.Api.Services;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        services.AddOptions<LibraryOptions>()
            .BindConfiguration(LibraryOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddScoped<IUserService, UserService>();
        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<IBranchService, BranchService>();
        services.AddScoped<IBookService, BookService>();
        services.AddScoped<IReservationService, ReservationService>();
        services.AddHostedService<ReservationSweepJob>();
        return services;
    }
}
