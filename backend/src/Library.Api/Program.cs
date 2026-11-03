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

// Production applies migrations in a deliberate deploy step, never on startup.
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
    var stopping = app.Lifetime.ApplicationStopping;
    await db.Database.MigrateAsync(stopping);
    await DevSeeder.SeedAsync(db, scope.ServiceProvider.GetRequiredService<TimeProvider>(), stopping);
}

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
    app.MapScalarApiReference().AllowAnonymous();
}

app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHealthChecks("/health").AllowAnonymous();

app.Run();
