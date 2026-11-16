using System.Text.Json.Serialization;
using Library.Api.Auth;
using Library.Api.Data;
using Library.Api.Data.Seed;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    // Enums by name only: a number like 7 would bind to an undefined enum value.
    .AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)));
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();

// Fail at startup, not on the first request, when the connection string is missing.
var connectionString = builder.Configuration.GetConnectionString("Library")
    ?? throw new InvalidOperationException("Connection string 'Library' is not set (user-secrets locally, env var when deployed).");
builder.Services.AddDbContext<LibraryDbContext>(options => options.UseNpgsql(connectionString));

builder.Services.AddHealthChecks().AddDbContextCheck<LibraryDbContext>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddLibraryAuth(builder.Environment);
builder.Services.AddApplicationServices();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
    var stopping = app.Lifetime.ApplicationStopping;
    // Production applies migrations in a deliberate deploy step, never on startup.
    if (app.Environment.IsDevelopment())
    {
        await db.Database.MigrateAsync(stopping);
    }

    // Production gets the real books for the demo, but no made-up people or activity.
    await DemoSeeder.SeedAsync(
        db, scope.ServiceProvider.GetRequiredService<TimeProvider>(), withPeople: app.Environment.IsDevelopment(), stopping);
}

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
    app.MapScalarApiReference().AllowAnonymous();
}
else
{
    app.UseHsts();
}

app.UseHttpsRedirection();
// The built React app is copied into wwwroot at deploy time, so the API and the site share one origin.
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHealthChecks("/health").AllowAnonymous();
// Client-side routes like /books/7 get the React app on reload...
app.MapFallbackToFile("index.html").AllowAnonymous();
// ...but an unknown API path stays a 404 instead of returning the app's HTML.
app.MapFallback("/api/{**path}", () => Results.NotFound());

app.Run();
