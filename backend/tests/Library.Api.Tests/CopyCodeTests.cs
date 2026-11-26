using Library.Api.Services;

namespace Library.Api.Tests;

public class CopyCodeTests
{
    [Fact]
    public void NewCode_Has16CharactersFromTheAlphabet()
    {
        var code = CopyCode.NewCode();

        Assert.Equal(16, code.Length);
        Assert.All(code, c => Assert.Contains(c, CopyCode.Alphabet));
    }

    [Fact]
    public void Alphabet_LeavesOutLookAlikeCharacters()
    {
        Assert.DoesNotContain('0', CopyCode.Alphabet);
        Assert.DoesNotContain('O', CopyCode.Alphabet);
        Assert.DoesNotContain('1', CopyCode.Alphabet);
        Assert.DoesNotContain('I', CopyCode.Alphabet);
    }

    [Fact]
    public void NewCode_DoesNotRepeat()
    {
        var codes = Enumerable.Range(0, 10_000).Select(_ => CopyCode.NewCode()).ToHashSet();

        Assert.Equal(10_000, codes.Count);
    }

    [Theory]
    [InlineData("K7QX2ABC3DEF4GHJ")]
    [InlineData("k7qx-2abc-3def-4ghj")]
    [InlineData(" K7QX 2ABC\t3DEF 4GHJ ")]
    public void Normalize_DropsSpacesAndDashesAndUpperCases(string typed)
    {
        Assert.Equal("K7QX2ABC3DEF4GHJ", CopyCode.Normalize(typed));
    }
}
