using System.Net;
using System.Text.RegularExpressions;
using Library.Api.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

// Read from the app's own endpoints, so a staff endpoint added later without its policy can't slip past these tests.
[Collection(ApiCollection.Name)]
public partial class RoleAccessTests(LibraryApiFactory factory)
{
    [Fact]
    public async Task EveryStaffEndpoint_RefusesAReader()
    {
        var endpoints = EndpointsWithPolicy(Policies.Librarian, Policies.Admin);
        Assert.Contains(endpoints, e => e.Route == "/api/loans/pending");
        Assert.Contains(endpoints, e => e.Multipart);
        Assert.Contains(endpoints, e => e.Route.StartsWith("/api/admin/books", StringComparison.Ordinal));

        await AssertAllForbiddenAsync(factory.CreateClientAs("dev-student-1"), endpoints);
    }

    [Fact]
    public async Task EveryAdminOnlyEndpoint_RefusesALibrarian()
    {
        var endpoints = EndpointsWithPolicy(Policies.Admin);
        Assert.Contains(endpoints, e => e.Route.StartsWith("/api/users", StringComparison.Ordinal));

        await AssertAllForbiddenAsync(factory.CreateClientAs("dev-librarian-1"), endpoints);
    }

    private static async Task AssertAllForbiddenAsync(HttpClient client, List<Endpoint> endpoints)
    {
        var allowed = new List<string>();
        foreach (var (method, route, multipart) in endpoints)
        {
            // An empty body: authorization runs before model binding, so the role check answers first. The book form
            // only matches a multipart request, so it gets an empty one.
            using var request = new HttpRequestMessage(new HttpMethod(method), route);
            if (multipart)
            {
                request.Content = new MultipartFormDataContent();
            }

            var response = await client.SendAsync(request);
            if (response.StatusCode != HttpStatusCode.Forbidden)
            {
                allowed.Add($"{method} {route} → {(int)response.StatusCode}");
            }
        }

        Assert.Empty(allowed);
    }

    private sealed record Endpoint(string Method, string Route, bool Multipart);

    // Every route whose controller or action requires one of the policies, with route parameters filled in so the
    // route still matches (a guid where the constraint asks for one).
    private List<Endpoint> EndpointsWithPolicy(params string[] policies) =>
        factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetOrderedMetadata<IAuthorizeData>().Any(a => policies.Contains(a.Policy)))
            .SelectMany(e => (e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? ["GET"])
                .Select(method => new Endpoint(
                    method,
                    "/" + RouteParameter().Replace(e.RoutePattern.RawText!, m => m.Value.Contains(":guid") ? Guid.NewGuid().ToString() : "1"),
                    e.Metadata.GetMetadata<IAcceptsMetadata>()?.ContentTypes.Any(t => t.StartsWith("multipart/", StringComparison.Ordinal)) == true)))
            .ToList();

    [GeneratedRegex(@"\{[^}]+\}")]
    private static partial Regex RouteParameter();
}
