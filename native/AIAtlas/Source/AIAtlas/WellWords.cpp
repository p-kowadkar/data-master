#include "EmberStreet.h"
#include "AIAtlasCharacter.h"
#include "StreetStory.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SEditableTextBox.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScaleBox.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/Text/STextBlock.h"

class SWellWords : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SWellWords) {}
	SLATE_END_ARGS()
	void Construct(const FArguments&, UEmberStreet* Model)
	{
		Street = Model;
		const auto Gold = FLinearColor(1,.67f,.26f);
		const auto Foam = FLinearColor(.38f,.94f,.84f);
		const auto Chalk = FLinearColor(.94f,.88f,.74f);
		auto Label = [](const FString& Text, int Size, FLinearColor Tint)
		{
			return SNew(STextBlock).Text(FText::FromString(Text))
				.Font(FCoreStyle::GetDefaultFontStyle("Bold",Size)).ColorAndOpacity(Tint);
		};
		Words = {TEXT("spark"),TEXT("demon destructo"),TEXT("ember"),TEXT("moon"),TEXT("light")};
		auto Choice = [&](const FString& Word)
		{
			return SNew(SButton).ContentPadding(FMargin(12,8)).OnClicked_Lambda([this,Word]
			{
				Pick(Word);
				return FReply::Handled();
			})[Label(Word,14,Chalk)];
		};
		auto Row = SNew(SHorizontalBox);
		for (const auto& Word : Words) Row->AddSlot().AutoWidth().Padding(2)[Choice(Word)];
		const bool Known = Model->Flags() & Street::Moon;
		ChildSlot.HAlign(HAlign_Center).VAlign(VAlign_Center)
		[
			SNew(SScaleBox).Stretch(EStretch::ScaleToFit).StretchDirection(EStretchDirection::DownOnly)
			[
				SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(.012f,.032f,.046f,.96f)).Padding(32)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()[Label(TEXT("BELL WELL    /    Arin's name is still here"),17,Gold)]
					+ SVerticalBox::Slot().AutoHeight().Padding(0,12)[Label(Model->Inscription(),19,Chalk)]
					+ SVerticalBox::Slot().AutoHeight().Padding(0,6)
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)[Label(TEXT("print(\""),23,Foam)]
						+ SHorizontalBox::Slot().FillWidth(1)[
							SAssignNew(Input,SEditableTextBox).Font(FCoreStyle::GetDefaultFontStyle("Regular",22))
							.HintText(FText::FromString(TEXT("type the exact words")))
							.OnTextCommitted_Lambda([this](const FText&,ETextCommit::Type Why)
							{
								if (Why == ETextCommit::OnEnter) Send();
							})
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)[Label(TEXT("\")"),23,Foam)]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(0,12)[Row]
					+ SVerticalBox::Slot().AutoHeight()[Label(Known ?
						TEXT("moonlight    /    Call or dismiss the wisp") :
						TEXT("Two words share one reflection. The water leaves no space."),14,Foam)]
					+ SVerticalBox::Slot().AutoHeight().Padding(0,18,0,0)[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth()[
							SNew(SButton).ContentPadding(11).OnClicked_Lambda([this]{ Send(); return FReply::Handled(); })
							[Label(TEXT("Speak   /   Enter"),15,Gold)]]
						+ SHorizontalBox::Slot().AutoWidth().Padding(8,0)[
							SNew(SButton).ContentPadding(11).OnClicked_Lambda([this]{ Street->Close(); return FReply::Handled(); })
							[Label(TEXT("Leave   /   Esc"),15,Chalk)]]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)[Label(TEXT("D-pad   Select     South   Speak"),12,Chalk)]
					]
				]
			]
		];
	}
	void Pick(const FString& Word)
	{
		Input->SetText(FText::FromString(Word==TEXT("light") && Input->GetText().ToString()==TEXT("moon") ?
			FString(TEXT("moonlight")) : Word));
	}
	void Send()
	{
		const FString Text = Input->GetText().ToString();
		if (Text.IsEmpty() || Text.Len()>48) Input->SetError(FText::FromString(TEXT("Use 1 to 48 characters.")));
		else if (Street.IsValid()) Street->Speak(Text);
	}
	virtual bool SupportsKeyboardFocus() const override { return true; }
	virtual FReply OnPreviewKeyDown(const FGeometry&, const FKeyEvent& Event) override
	{
		const FKey K = Event.GetKey();
		if (K == EKeys::Escape || K == EKeys::Gamepad_FaceButton_Right) Street->Close();
		else if (K == EKeys::Enter || K == EKeys::Gamepad_FaceButton_Bottom) Send();
		else if (K == EKeys::Gamepad_DPad_Left || K == EKeys::Gamepad_DPad_Right)
		{
			Index = (Index + (K==EKeys::Gamepad_DPad_Left ? -1 : 1) + Words.Num()) % Words.Num();
			Pick(Words[Index]);
		}
		else return FReply::Unhandled();
		return FReply::Handled();
	}
	TSharedPtr<SEditableTextBox> Input;
private:
	TWeakObjectPtr<UEmberStreet> Street;
	int32 Index = -1;
	TArray<FString> Words;
};

void UEmberStreet::Listen()
{
	if (Sheet || !Hero->AtWell() || !(Flags() & Street::Missing) || UGameplayStatics::IsGamePaused(this)) return;
	auto* PC = Cast<APlayerController>(Hero->GetController());
	auto* View = GetWorld()->GetGameViewport();
	if (!PC || !View || !PC->SetPause(true)) return;
	Hero->SprintOff();
	Hero->FocusOff();
	Hero->StopJumping();
	PC->FlushPressedKeys();
	auto Panel = SNew(SWellWords,this);
	Sheet = Panel;
	View->AddViewportWidgetContent(Panel,100);
	// Offscreen Slate has no platform window for a native input method.
	TSharedPtr<SWidget> Focus = Panel->Input;
	if (FParse::Param(FCommandLine::Get(),TEXT("RenderOffscreen"))) Focus = Sheet;
	PC->SetInputMode(FInputModeUIOnly().SetWidgetToFocus(Focus).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock));
	PC->bShowMouseCursor = true;
}

void UEmberStreet::Close()
{
	if (!Sheet) return;
	GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Sheet.ToSharedRef());
	Sheet.Reset();
	auto* PC = CastChecked<APlayerController>(Hero->GetController());
	PC->bShowMouseCursor = false;
	PC->SetInputMode(FInputModeGameOnly());
	PC->FlushPressedKeys();
	PC->SetPause(false);
}

#if !UE_BUILD_SHIPPING
void UEmberStreet::TypeWord(const FString& Word)
{
	auto Panel = StaticCastSharedPtr<SWellWords>(Sheet);
	Panel->Input->SetText(FText::FromString(Word));
	Panel->Send();
}
#endif
