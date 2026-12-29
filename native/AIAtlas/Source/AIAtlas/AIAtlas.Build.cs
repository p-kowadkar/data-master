// Copyright Epic Games, Inc. All Rights Reserved.

using UnrealBuildTool;

public class AIAtlas : ModuleRules
{
    public AIAtlas(ReadOnlyTargetRules Target) : base(Target)
    {
        if (Target.Configuration != UnrealTargetConfiguration.Shipping)
        {
            PrivateDependencyModuleNames.AddRange(new[] { "AudioMixer", "AudioMixerCore", "NonRealtimeAudioRenderer" });
        }
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "InputCore" });
        PrivateDependencyModuleNames.AddRange(new[] { "EnhancedInput", "UMG", "Slate", "SlateCore", "RHI", "RenderCore", "ImageCore" });
    }
}
