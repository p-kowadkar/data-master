// Copyright Epic Games, Inc. All Rights Reserved.


#include "AIAtlasPlayerController.h"
#include "BellWorkshop.h"
#include "AtlasFolio.h"
#include "InputKeyEventArgs.h"
#include "EnhancedInputSubsystems.h"
#include "Engine/LocalPlayer.h"
#include "InputMappingContext.h"
#include "Blueprint/UserWidget.h"
#include "AIAtlas.h"
#include "Widgets/Input/SVirtualJoystick.h"

AAIAtlasPlayerController::AAIAtlasPlayerController()
{
	Folio = CreateDefaultSubobject<UAtlasFolio>(TEXT("PlayerFolio"));
	Workshop = CreateDefaultSubobject<UBellWorkshop>(TEXT("Workshop"));
}

bool AAIAtlasPlayerController::InputKey(const FInputKeyEventArgs& Params)
{
	if (Folio && Folio->Journal)
	{
		if (Params.Event==IE_Axis && FMath::Abs(Params.AmountDepressed)>.12f)
			Folio->Pad=Params.Key.IsGamepadKey();
		if (Folio->Handle(Params.Key, Params.Event)) return true;
		FInputKeyEventArgs Mapped=Params;
		Mapped.Key=Folio->Translate(Params.Key);
		return !Mapped.Key.IsValid() || Super::InputKey(Mapped);
	}
	return Super::InputKey(Params);
}

void AAIAtlasPlayerController::BeginPlay()
{
	Super::BeginPlay();

	// only spawn touch controls on local player controllers
	if (IsLocalPlayerController() && ShouldUseTouchControls())
	{
		// spawn the mobile controls widget
		MobileControlsWidget = CreateWidget<UUserWidget>(this, MobileControlsWidgetClass);

		if (MobileControlsWidget)
		{
			// add the controls to the player screen
			MobileControlsWidget->AddToPlayerScreen(0);

		} else {

			UE_LOG(LogAIAtlas, Error, TEXT("Could not spawn mobile controls widget."));

		}

	}
}

void AAIAtlasPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();

	// only add IMCs for local player controllers
	if (IsLocalPlayerController())
	{
		// Add Input Mapping Contexts
		if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer()))
		{
			for (UInputMappingContext* CurrentContext : DefaultMappingContexts)
			{
				Subsystem->AddMappingContext(CurrentContext, 0);
			}

			// only add these IMCs if we're not using mobile touch input
			if (!ShouldUseTouchControls())
			{
				for (UInputMappingContext* CurrentContext : MobileExcludedMappingContexts)
				{
					Subsystem->AddMappingContext(CurrentContext, 0);
				}
			}
		}
	}
}

bool AAIAtlasPlayerController::ShouldUseTouchControls() const
{
	// are we on a mobile platform? Should we force touch?
	return SVirtualJoystick::ShouldDisplayTouchInterface() || bForceTouchControls;
}
