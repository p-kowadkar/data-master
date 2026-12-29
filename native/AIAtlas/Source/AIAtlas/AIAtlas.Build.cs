// Copyright Epic Games, Inc. All Rights Reserved.

using UnrealBuildTool;

public class AIAtlas : ModuleRules
{
    public AIAtlas(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "InputCore" });
        PrivateDependencyModuleNames.AddRange(new[] { "EnhancedInput", "UMG", "Slate", "RHI", "RenderCore", "ImageCore" });
    }
}
