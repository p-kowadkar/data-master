#include "AtlasFolio.h"
#include "BellJournal.h"
#include "AIAtlasCharacter.h"
#include "Engine/GameViewportClient.h"
#include "Engine/Texture2D.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Images/SImage.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScaleBox.h"
#include "Widgets/SOverlay.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/Text/STextBlock.h"

class SAtlasFolio : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SAtlasFolio) {}
	SLATE_END_ARGS()
	void Construct(const FArguments&,UAtlasFolio* F)
	{
		Model=F;
		using M=UAtlasFolio;
		const FLinearColor Gold(1,.63,.21), Cream(1,.94,.81), Sky(.46,.92,.91), Ash(.68,.77,.83), Ink(.006,.014,.033,.96);
		const bool Main=F->Menu==M::Cover, Book=F->Menu==M::Notes, End=F->Menu==M::Finale;
		const bool Narrow=Main || F->Menu==M::Rest;
		const float Width=Narrow ? 438 : 587;
		const TCHAR* Titles[]={TEXT("AI ATLAS"),TEXT("Paused"),TEXT("Field journal"),TEXT("Settings"),TEXT("Keyboard & mouse"),
			TEXT("Controller"),TEXT("Journeys"),TEXT("At dawn, Bellwood"),TEXT("Save failed")};
		const FSlateBrush* White=FCoreStyle::Get().GetBrush("WhiteBrush");
		auto Stack=SNew(SVerticalBox);
		auto Text=[&](FString Line,int32 Size,FLinearColor Color,float Gap,FName Style="Regular")
		{
			Stack->AddSlot().AutoHeight().Padding(0,Gap,0,0)[SNew(STextBlock).Text(FText::FromString(Line))
				.Font(FCoreStyle::GetDefaultFontStyle(Style,Size)).WrapTextAt(Width).ColorAndOpacity(Color)];
		};
		if (Main) Text(TEXT("E M B E R F A L L      /      I"),13,Sky,0,"Bold");
		else Text(TEXT("A I    A T L A S      /      E M B E R F A L L"),13,Gold,0,"Bold");
		Text(Titles[F->Menu],Main ? 61 : 32,Cream,Main ? 8 : 11,"Bold");
		if (Main) Text(TEXT("T H E    A W A K E N I N G"),18,Gold,0,"Bold");
		Stack->AddSlot().AutoHeight().Padding(0,20,0,14)[SNew(SBox).WidthOverride(Width).HeightOverride(2)
			[SNew(SImage).Image(White).ColorAndOpacity(FLinearColor(.77,.46,.14,.8))]];
		const auto* J=F->Journal.Get();
		if (Narrow || Book)
		{
			FString Place=FString::Printf(TEXT("Journey %02d     /     "),J->ActiveProfile+1);
			Text(Place+F->Objective(),15,Sky,3,"Bold");
			if (J->ReadOnly || J->LastWriteFailed) Text(TEXT("Saving unavailable. Progress is temporary."),15,Gold,6);
			else if (J->Recovered) Text(TEXT("Previous checkpoint recovered."),15,Gold,6);
		}
		if (Book)
		{
			Text(F->Detail(),19,Cream,16);
			Text(TEXT("In the field"),16,Gold,28,"Bold");
			Text(F->Legend(TEXT("X interact     V camera     Tab book     F speak\nSpace jump or mantle     Shift sprint\nMove + Ctrl dodge     RMB focus     LMB Spark")),16,Cream,8);
			Text(TEXT("Beyond the well"),16,Gold,22,"Bold");
			Text(F->Legend(TEXT("E lift in the Archive     G return from battle\nQ Rain     E Arc     R Echo     F Resonance")),16,Cream,8);
			Text(TEXT("Echo uses a limited Python subset. Preview freely. Only a submitted test can turn the floor."),16,Ash,20);
		}
		if (End)
		{
			Text(TEXT("Two cups on the counter. Only one still warm."),19,Gold,15);
			Text(TEXT("Nia turns the boot over. Pressed into the mud is a toll stamp from Bellwood Road."),20,Cream,23);
			Text(TEXT("The bell is back. The band is playing.\nSomewhere beyond the gate, a flute is missing."),18,Cream,23);
			Text(J->Page->Archive.Courier() ? TEXT("The courier offers to show you the way.") : TEXT("Nia pockets the boot for the road."),17,Sky,24);
			Text(TEXT("END OF THE PROLOGUE"),14,Gold,34,"Bold");
		}
		if (F->Menu==M::Slots) Text(TEXT("Choose a local journey. Each keeps its own checkpoints, book and discoveries."),18,Cream,10);
		if (F->Menu==M::Leave) Text(TEXT("The last checkpoint could not be written. Leaving now loses any unsaved changes."),18,Cream,8);
		if (F->Menu==M::Controller) Text(TEXT("Left stick to move, right to look. D-pad to navigate menus. Select an action to rebind."),15,Ash,3);
		if (F->Menu==M::Keyboard) Text(TEXT("Select an action, then press a key or mouse button. A shared key swaps the two actions."),15,Ash,3);
		if (F->Menu==M::Options) Text(TEXT("Left or right to change. Changes save automatically."),15,Ash,3);
		Stack->AddSlot().AutoHeight().Padding(0,Main ? 30 : 18,0,0)[SNullWidget::NullWidget];
		for (int I=0; I<FMath::Min(F->Rows(),9); ++I)
		{
			Stack->AddSlot().AutoHeight().Padding(0,2)[SNew(SBox).HeightOverride(Narrow ? 54 : 47)
			[SNew(SButton).ButtonStyle(FCoreStyle::Get(),"NoBorder").IsFocusable(false).ContentPadding(0)
				.OnHovered_Lambda([F,I]{ if (!F->Capture) F->Cursor=I+F->First; })
				.OnClicked_Lambda([F,I]{F->Choose(I+F->First);return FReply::Handled();})
			[SNew(SBorder).BorderImage(White).Padding(17,0).VAlign(VAlign_Center)
				.BorderBackgroundColor_Lambda([F,I,Gold]{ return F->Cursor==I+F->First ? Gold : FLinearColor(.024,.056,.094,.86); })
			[SNew(STextBlock).Font(FCoreStyle::GetDefaultFontStyle("Bold",Narrow ? 18 : 16))
				.ColorAndOpacity_Lambda([F,I,Ink,Cream]{return FSlateColor(F->Cursor==I+F->First ? Ink : Cream);})
				.Text_Lambda([F,I]{return FText::FromString(F->Row(I+F->First));})]]]];
		}
		Stack->AddSlot().AutoHeight().Padding(0,19,0,0)[SNew(STextBlock).ColorAndOpacity(Ash)
			.Font(FCoreStyle::GetDefaultFontStyle("Regular",14)).WrapTextAt(Width)
			.Text_Lambda([F]{
				if (!F->Notice.IsEmpty()) return FText::FromString(F->Notice);
				if (F->Rows()>9) return FText::FromString(FString::Printf(TEXT("%02d / %02d     Scroll or use the D-pad     /     Esc   Back"),F->Cursor+1,F->Rows()));
				return FText::FromString(F->Menu==M::Cover ? TEXT("Enter   /   South     Select") : TEXT("Esc   /   East     Back")); })];
		auto Body=SNew(SOverlay);
		if (F->Title || End)
		{
			Paint.SetResourceObject(F->CoverArt);
			Paint.DrawAs=ESlateBrushDrawType::Image;
			Body->AddSlot()[SNew(SImage).Image(&Paint)];
		}
		Body->AddSlot().HAlign(HAlign_Left)[SNew(SBox).WidthOverride(Width+144)
			[SNew(SBorder).BorderImage(White).BorderBackgroundColor(Main ? FLinearColor(0,.004,.015,.17) : Ink)
			.Padding(FMargin(72,0)).VAlign(VAlign_Center)[Stack]]];
		ChildSlot[SNew(SBorder).BorderImage(White).Padding(0).BorderBackgroundColor(F->Title || End ? FLinearColor::Black : FLinearColor(.002,.006,.016,.56))
			[SNew(SScaleBox).Stretch(EStretch::ScaleToFit)[SNew(SBox).WidthOverride(1600).HeightOverride(900)[Body]]]];
	}
	virtual bool SupportsKeyboardFocus() const override { return true; }
	virtual FReply OnPreviewKeyDown(const FGeometry&,const FKeyEvent& E) override
	{
		if (!E.IsRepeat()) Model->Handle(E.GetKey(),IE_Pressed);
		return FReply::Handled();
	}
	virtual FReply OnPreviewMouseButtonDown(const FGeometry&,const FPointerEvent& E) override
	{
		if (!Model->Capture) return FReply::Unhandled();
		Model->Handle(E.GetEffectingButton(),IE_Pressed);
		return FReply::Handled();
	}
	virtual FReply OnMouseWheel(const FGeometry&,const FPointerEvent& E) override
	{
		if (!Model->Capture) Model->Handle(E.GetWheelDelta()>0 ? EKeys::Up : EKeys::Down,IE_Pressed);
		return FReply::Handled();
	}
private:
	UAtlasFolio* Model=nullptr;
	FSlateBrush Paint;
};

void UAtlasFolio::Open(Page To)
{
	auto* View=GetWorld()->GetGameViewport();
	if (!View || (!Panel && !PC()->SetPause(true))) return;
	if (Panel) View->RemoveViewportWidgetContent(Panel.ToSharedRef());
	Menu=To;
	Cursor=First=0;
	Capture=false;
	Notice.Reset();
	if (auto* Pawn=Cast<AAIAtlasCharacter>(PC()->GetPawn()))
	{
		Pawn->FocusOff(); Pawn->SprintOff(); Pawn->StopJumping();
	}
	PC()->FlushPressedKeys();
	Panel=SNew(SAtlasFolio,this);
	View->AddViewportWidgetContent(Panel.ToSharedRef(),110);
	PC()->bShowMouseCursor=true;
	PC()->SetInputMode(FInputModeUIOnly().SetWidgetToFocus(Panel).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock));
}

void UAtlasFolio::Resume()
{
	if (!Panel) return;
	GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Panel.ToSharedRef());
	Panel.Reset();
	PC()->FlushPressedKeys();
	PC()->bShowMouseCursor=false;
	PC()->SetInputMode(FInputModeGameOnly().SetConsumeCaptureMouseDown(false));
	PC()->SetPause(false);
	Title=false;
	Soundtrack();
}
