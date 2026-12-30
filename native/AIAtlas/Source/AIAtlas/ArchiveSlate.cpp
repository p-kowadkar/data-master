#include "TurningArchive.h"
#include "BellJournal.h"
#include "BellScript.h"
#include "AIAtlasCharacter.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SMultiLineEditableTextBox.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScaleBox.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/Text/STextBlock.h"

class SArchiveSlate : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SArchiveSlate) {}
	SLATE_END_ARGS()
	TSharedPtr<SMultiLineEditableTextBox> Input;

	void Construct(const FArguments&,UTurningArchive* Model)
	{
		using namespace AtlasTrial;
		Hall=Model;
		const bool IsWard=Hall->Desk==Ward, IsRing=Hall->Desk==Ring, IsLoop=Hall->Desk==Loops;
		const FLinearColor Sky(.41,.80,1), Cream(1,.91,.76), Gold(1,.64,.19), Muted(.62,.74,.9);
		const FLinearColor Color = IsRing ? Gold : IsLoop ? FLinearColor(.19,1,.86) : FLinearColor(.84,.63,1);
		const TCHAR* Title = Hall->VaultDesk() ? TEXT("Traptrix    /    Forecast the fault") : IsWard ? TEXT("The ward bench") : IsLoop ? TEXT("The bell orbit") :
			IsRing ? TEXT("The sentinel's trial") : TEXT("The split prism");
		const TCHAR* Rule = IsWard ? TEXT("Two matching lights are safe. A single light above 0.5 means a trap.") :
			IsRing ? TEXT("Print once per step. Walk below the limit. Jump at the limit and beyond.") :
			IsLoop ? TEXT("Count follows the row. Every cast rings the next bell.") :
			TEXT("Print one move per plate. The middle plate is exactly at the threshold.");
		auto Label = [](const FString& Text,int Size,FLinearColor Tint)
		{
			return SNew(STextBlock).Text(FText::FromString(Text)).ColorAndOpacity(Tint)
				.Font(FCoreStyle::GetDefaultFontStyle("Bold",Size));
		};
		auto Action = [=](FString TitleText,FLinearColor Tint,TFunction<void()> Invoke)
		{
			return SNew(SButton).ContentPadding(FMargin(10,7)).ButtonColorAndOpacity(FLinearColor(.08,.15,.29))
				.OnClicked_Lambda([Invoke]{ Invoke(); return FReply::Handled(); })[Label(TitleText,13,Tint)];
		};
		auto Controls = SNew(SHorizontalBox);
		auto Add = [&](FString Key,FLinearColor Tint,TFunction<void()> Press)
		{
			Controls->AddSlot().AutoWidth().Padding(0,0,7,0)[Action(Key,Tint,Press)];
		};
		if (IsWard)
		{
			Add(TEXT("- unit"),Sky,[this]{ Change(-1); });
			Add(TEXT("+ unit"),Sky,[this]{ Change(1); });
			if (!Hall->VaultDesk()) Add(TEXT("Next pair"),Sky,[this]{ NextExample(); });
			Add(TEXT("Train   /   South"),Color,[this]{ Hall->Run(false); });
			Add(TEXT("Safe   /   West"),Cream,[this]{ Hall->Decide(false); });
			Add(TEXT("Trap   /   North"),Gold,[this]{ Hall->Decide(true); });
		}
		else
		{
			if (IsRing || IsLoop) Add(TEXT("Range"),Sky,[this]{ SwitchToken(true); });
			if (!IsLoop) Add(TEXT("Boundary"),Sky,[this]{ SwitchToken(false); });
			if (!IsRing) Add(TEXT("Next input"),Sky,[this]{ NextExample(); });
			Add(TEXT("Preview"),Cream,[this]{ Hall->Run(false); });
			Add(IsRing ? TEXT("Submit trial") : TEXT("Test rows"),Color,[this]{ Hall->Run(true); });
			Add(TEXT("Watch"),Cream,[this]{ Hall->Replay(false); });
			Add(TEXT("Sage"),Gold,[this]{ Hall->Replay(true); });
			if (IsLoop) Add(TEXT("Equip Echo"),Gold,[this]{ Hall->CarryEcho(); });
		}

		auto Page = SNew(SVerticalBox);
		auto Line = [&](TSharedRef<SWidget> Child,float Top=9)
		{
			Page->AddSlot().AutoHeight().Padding(0,Top,0,0)[Child];
		};
		Line(Label(Hall->VaultDesk() ? TEXT("THE VAULT       /       FORMAL FORECAST") : IsRing ? TEXT("TURNING ARCHIVE       /       FORMAL TRIAL") :
			TEXT("TURNING ARCHIVE       /       FREE PRACTICE"),11,Gold),0);
		Line(Label(Title,25,Color),4);
		Line(Label(Rule,15,Cream),5);
		if (IsWard)
		{
			Line(SNew(SBox).HeightOverride(203)[
				SNew(STextBlock).Text_Lambda([this]{return FText::FromString(Hall->WardText());})
				.ColorAndOpacity(Sky).Font(FCoreStyle::GetDefaultFontStyle("Bold",15))],19);
		}
		else
		{
			Line(SNew(STextBlock).Text_Lambda([this]{return FText::FromString(Hall->RowText());})
				.ColorAndOpacity(Sky).Font(FCoreStyle::GetDefaultFontStyle("Bold",14)));
			if (Hall->State().Remedy) Line(Label(Hall->PreviousText(),13,Gold));
			Line(SNew(SBox).HeightOverride(IsRing ? 187 : 166)[
				SAssignNew(Input,SMultiLineEditableTextBox).Text(FText::FromString(Hall->Source()))
				.Font(FCoreStyle::GetDefaultFontStyle("Mono",16)).ForegroundColor(Cream).FocusedForegroundColor(Color)
				.BackgroundColor(FLinearColor(.26,.39,.58)).Padding(11).MaximumLength(BellScript::MaxSource)
				.AutoWrapText(true).RevertTextOnEscape(false).ClearTextSelectionOnFocusLoss(false)
				.OnTextChanged_Lambda([this](const FText& Text){ Hall->Edit(Text.ToString()); })]);
			Line(SNew(STextBlock).Text_Lambda([this]
			{
				const auto& R=Hall->LastRun;
				if (R.Status==AtlasTrial::Outcome::Invalid)
					return FText::FromString(Hall->Desk==AtlasTrial::Ring ? TEXT("Preview stays here. A missed submission turns the ring toward a workshop.") :
						TEXT("Watch replays your trace. Sage demonstrates the first input."));
				FString Trace=TEXT("Trace     ");
				for (int I=0; I<R.Emitted; ++I) Trace+=R.Trace[I]=='J' ? TEXT("jump   ") : R.Trace[I]=='W' ? TEXT("walk   ") : TEXT("o   ");
				return FText::FromString(Trace);
			}).ColorAndOpacity(Color).Font(FCoreStyle::GetDefaultFontStyle("Bold",13)));
		}
		Line(Controls,15);
		Line(SNew(SBox).HeightOverride(47)[SNew(STextBlock).WrapTextAt(810)
			.Text_Lambda([this]{return FText::FromString(Hall->Feedback);})
			.ColorAndOpacity_Lambda([this,Cream]{return FSlateColor(Hall->Problem ? FLinearColor(1,.49,.32) : Cream);})
			.Font(FCoreStyle::GetDefaultFontStyle("Bold",14))],13);
		Line(Label(Hall->VaultDesk() ? TEXT("D-pad    Width     /     South    Train     /     Choose Safe or Trap to submit") : IsWard ? TEXT("D-pad   Width      RB   Next pair      B   Leave") :
			TEXT("D-pad   Edit      South   Submit      West   Preview      North   Sage      B   Leave"),12,Muted),2);
		Line(SNew(SHorizontalBox)
			+SHorizontalBox::Slot().AutoWidth()[Action(TEXT("Leave   /   Esc"),Cream,[this]{ Hall->Close(); })]
			+SHorizontalBox::Slot().AutoWidth().Padding(8,0)[Action(TEXT("Cancel run"),Cream,[this]{ Hall->Cancel(); })]
			+SHorizontalBox::Slot().FillWidth(1)[SNullWidget::NullWidget]
			+SHorizontalBox::Slot().AutoWidth()[SNew(SButton).ContentPadding(9).ButtonColorAndOpacity(FLinearColor(.08,.15,.29))
				.OnClicked_Lambda([this]{ Slow(); return FReply::Handled(); })
				[SNew(STextBlock).Text_Lambda([this]{return FText::FromString(Hall->State().Reduced ?
					TEXT("Reduced motion   /   Slow") : TEXT("Full motion   /   Normal"));}).ColorAndOpacity(Sky)
					.Font(FCoreStyle::GetDefaultFontStyle("Bold",12))]]);
		ChildSlot.HAlign(HAlign_Center).VAlign(VAlign_Center)[
			SNew(SScaleBox).Stretch(EStretch::ScaleToFit).StretchDirection(EStretchDirection::DownOnly)[
				SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(Color).Padding(1)[
					SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
						.BorderBackgroundColor(FLinearColor(.009,.022,.061,.99)).Padding(FMargin(30,22))
						[SNew(SBox).WidthOverride(816)[Page]]]]];
	}

	virtual bool SupportsKeyboardFocus() const override { return true; }
	virtual FReply OnPreviewKeyDown(const FGeometry&,const FKeyEvent& Event) override
	{
		const auto K=Event.GetKey();
		const bool Bench=Hall->Desk==AtlasTrial::Ward;
		if (K==EKeys::Escape || K==EKeys::Gamepad_FaceButton_Right) Hall->Close();
		else if (K==EKeys::Gamepad_DPad_Left || K==EKeys::Gamepad_DPad_Right)
		{
			if (Bench) Change(K==EKeys::Gamepad_DPad_Left ? -1 : 1);
			else SwitchToken(K==EKeys::Gamepad_DPad_Left);
		}
		else if (K==EKeys::Gamepad_DPad_Up) Slow();
		else if (K==EKeys::Gamepad_DPad_Down) Hall->Cancel();
		else if (K==EKeys::Gamepad_RightShoulder) NextExample();
		else if (K==EKeys::Gamepad_LeftShoulder) Hall->Replay(false);
		else if (K==EKeys::Gamepad_Special_Right) Hall->CarryEcho();
		else if (K==EKeys::Gamepad_FaceButton_Bottom || (Event.IsControlDown() && K==EKeys::Enter)) Hall->Run(!Bench);
		else if (K==EKeys::Gamepad_FaceButton_Left) { if (Bench) Hall->Decide(false); else Hall->Run(false); }
		else if (K==EKeys::Gamepad_FaceButton_Top) { if (Bench) Hall->Decide(true); else Hall->Replay(true); }
		else return FReply::Unhandled();
		return FReply::Handled();
	}
private:
	UTurningArchive* Hall;
	void Slow() { Hall->State().Reduced=!Hall->State().Reduced; }
	void Change(int Step)
	{
		Hall->Cancel();
		Hall->State().Width=FMath::Clamp(Hall->State().Width+Step,0,4);
		Hall->Trained=false;
		Hall->Feedback=TEXT("Train the new ward to compare its score.");
	}
	void NextExample()
	{
		if (Hall->Desk==AtlasTrial::Ring || Hall->VaultDesk()) return;
		Hall->Cancel();
		auto& S=Hall->State();
		if (Hall->Desk==AtlasTrial::Ward) S.Reading=(S.Reading+1)%8;
		else S.Practice=(S.Practice+1)%(Hall->Desk==AtlasTrial::Loops ? 4 : 6);
		Hall->Feedback=TEXT("Input changed. Try the same solution.");
	}
	void SwitchToken(bool Range)
	{
		FString Text=Hall->Source();
		if (Range)
		{
			const auto* Fixed=Hall->Desk==AtlasTrial::Loops ? TEXT("range(3)") : TEXT("range(4)");
			if (Text.Contains(TEXT("range(count)"))) Text.ReplaceInline(TEXT("range(count)"),Fixed);
			else Text.ReplaceInline(Fixed,TEXT("range(count)"));
		}
		else if (Text.Contains(TEXT(">="))) Text.ReplaceInline(TEXT(">="),TEXT(">"));
		else Text.ReplaceInline(TEXT(">"),TEXT(">="));
		if (Text.Len()<=BellScript::MaxSource) Input->SetText(FText::FromString(Text));
	}
};

void UTurningArchive::Open(int Room)
{
	if (Editing() || Moving || UGameplayStatics::IsGamePaused(this)) return;
	auto* PC = Cast<APlayerController>(Hero->GetController());
	auto* View = GetWorld()->GetGameViewport();
	if (!PC || !View || !PC->SetPause(true)) return;
	Desk=Room;
	Playback=0;
	Trained=false;
	Cancel();
	Feedback=VaultDesk() ? TEXT("A wrong forecast returns you here. Training and changing width are free.") : Unsaved ? TEXT("Journal unavailable. Practice is still open.") : TEXT("Your draft stays in this room when you leave.");
	Hero->SprintOff();
	Hero->FocusOff();
	Hero->StopJumping();
	PC->FlushPressedKeys();
	auto Book=SNew(SArchiveSlate,this);
	Sheet=Book;
	View->AddViewportWidgetContent(Book,100);
	TSharedPtr<SWidget> Focus=Sheet;
	if (Book->Input && !FParse::Param(FCommandLine::Get(),TEXT("RenderOffscreen"))) Focus=Book->Input;
	PC->SetInputMode(FInputModeUIOnly().SetWidgetToFocus(Focus).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock));
	PC->bShowMouseCursor=true;
}

void UTurningArchive::Close(bool Save)
{
	if (!Sheet) return;
	Cancel();
	if (auto* View=GetWorld()->GetGameViewport()) View->RemoveViewportWidgetContent(Sheet.ToSharedRef());
	Sheet.Reset();
	if (auto* PC=Cast<APlayerController>(Hero->GetController()))
	{
		PC->bShowMouseCursor=false;
		PC->SetInputMode(FInputModeGameOnly());
		PC->FlushPressedKeys();
		PC->SetPause(false);
	}
	if (Save) Store();
}

#if !UE_BUILD_SHIPPING
void UTurningArchive::TypeFixture(const FString& Text)
{
	auto Book=StaticCastSharedPtr<SArchiveSlate>(Sheet);
	if (Book && Book->Input) Book->Input->SetText(FText::FromString(Text));
}
#endif
