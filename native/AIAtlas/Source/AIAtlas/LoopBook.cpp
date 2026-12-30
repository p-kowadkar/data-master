#include "BellWorkshop.h"
#include "Brushes/SlateColorBrush.h"
#include "Framework/Application/SlateApplication.h"
#include "Rendering/DrawElements.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SMultiLineEditableTextBox.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScaleBox.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/SLeafWidget.h"
#include "Widgets/Text/STextBlock.h"

namespace
{
const FLinearColor Ink(.012f,.027f,.043f);
const FLinearColor Panel(.022f,.060f,.079f);
const FLinearColor Paper(.94f,.87f,.69f);
const FLinearColor Mint(.23f,.89f,.77f);
const FLinearColor BrassTone(1,.63f,.20f);
const FLinearColor Dim(.50f,.66f,.69f);
const FLinearColor Coral(1,.38f,.25f);

FSlateFontInfo Face(int Size, const char* Name = "Regular")
{
	return FCoreStyle::GetDefaultFontStyle(FName(ANSI_TO_TCHAR(Name)), Size);
}

class SChimeRow : public SLeafWidget
{
public:
	SLATE_BEGIN_ARGS(SChimeRow) {}
	SLATE_END_ARGS()
	void Construct(const FArguments&, UBellWorkshop* Model)
	{
		Workshop = Model;
		ForceVolatile(true);
	}
	virtual FVector2D ComputeDesiredSize(float) const override { return FVector2D(410,148); }
	virtual int32 OnPaint(const FPaintArgs&, const FGeometry& G, const FSlateRect&, FSlateWindowElementList& Out,
		int32 Layer, const FWidgetStyle&, bool) const override
	{
		if (!Workshop.IsValid()) return Layer;
		auto Rect = [&](float X, float Y, float W, float H, FLinearColor Color)
		{
			FSlateDrawElement::MakeBox(Out,Layer,G.ToPaintGeometry(FVector2f(W,H), FSlateLayoutTransform(FVector2f(X,Y))),
				FCoreStyle::Get().GetBrush("WhiteBrush"), ESlateDrawEffect::None, Color);
		};
		const int32 Count = Workshop->BellCount(), Played = Workshop->Lit();
		const float Width = G.GetLocalSize().X;
		const float Step = FMath::Min(92.f, (Width-20)/Count);
		Rect(0,26,Width,2,Dim);
		for (int N = 0; N < Count; ++N)
		{
			const float X = Width*.5f + (N-(Count-1)*.5f)*Step;
			const bool Active = N < Played;
			const FLinearColor Color = Active ? Mint : Workshop->Failed() ? Coral : BrassTone;
			const float Lift = N+1 == Played ? 5 : 0;
			Rect(X-1,27,2,27,Dim);
			Rect(X-5,47-Lift,10,8,Color);
			for (int Row=0; Row<38; ++Row)
			{
				const float Half = 7 + 11*FMath::Sqrt(FMath::Min(1.f, Row/14.f)) + .035f*FMath::Square(FMath::Max(0,Row-26));
				Rect(X-Half,54+Row-Lift,2*Half,1.3f,Color);
			}
			Rect(X-25,92-Lift,50,6,Color);
			Rect(X-5,100-Lift,10,6,Color);
			Rect(X-16,123,32,3,Active ? Mint : Ink);
			if (N+1 == Played) Rect(X-5,22,10,10,Mint);
		}
		for (int N=Count; N<Played; ++N) Rect(Width-12-(N-Count)*13,8,8,8,Coral);
		return Layer;
	}
private:
	TWeakObjectPtr<UBellWorkshop> Workshop;
};
}

class SLoopBook : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SLoopBook) {}
	SLATE_END_ARGS()

	void Construct(const FArguments&, UBellWorkshop* Model)
	{
		W = Model;
		Buttons.SetNormal(FSlateColorBrush(FLinearColor::White))
			.SetHovered(FSlateColorBrush(FLinearColor(1.3f,1.3f,1.3f)))
			.SetPressed(FSlateColorBrush(FLinearColor(.65f,.65f,.65f)))
			.SetNormalPadding(FMargin(2)).SetPressedPadding(FMargin(2,3,2,1));
		const auto* White = FCoreStyle::Get().GetBrush("WhiteBrush");
		const auto Title = [](const TCHAR* Text, int Size, FLinearColor Color)
		{
			return SNew(STextBlock).Text(FText::FromString(Text)).Font(Face(Size,"Bold")).ColorAndOpacity(Color);
		};

		auto Rows = SNew(SHorizontalBox);
		for (const int N : {1,2,3,4,5,6})
		{
			Rows->AddSlot().FillWidth(1).Padding(3,0)
			[
				SNew(SButton).ButtonStyle(&Buttons).HAlign(HAlign_Center).ContentPadding(FMargin(6,7))
				.ButtonColorAndOpacity_Lambda([this,N]{ return W->BellCount() == N ? Mint : Ink; })
				.OnClicked_Lambda([this,N]{ W->Choose(N); return FReply::Handled(); })
				[SNew(STextBlock).Text(FText::AsNumber(N)).Font(Face(14,"Bold"))
					.ColorAndOpacity_Lambda([this,N]{ return FSlateColor(W->BellCount()==N ? Ink : Paper); })]
			];
		}
		auto Header = SNew(SHorizontalBox)
			+SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center)
			[Title(Model->SwarmPractice() ? TEXT("Swarm stagger") : Model->FieldPractice() ? TEXT("Moving locks") : TEXT("Loop workshop"),28,Paper)]
			+SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0,0,25,0)
			[Title(Model->RemembersArin() ? TEXT("Arin   /   One muddy boot") : TEXT(""),12,BrassTone)]
			+SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0,0,22,0)
			[SNew(STextBlock).Font(Face(12,"Bold")).ColorAndOpacity(Mint)
				.Text_Lambda([this]{ return FText::FromString(W->Revision() ?
					FString::Printf(TEXT("ECHO   /   REV %d"), W->Revision()) : TEXT("ECHO   /   UNEQUIPPED")); })]
			+SHorizontalBox::Slot().AutoWidth()[Button(TEXT("Return   Esc"), [this]{ W->Close(); })];

		auto Left = SNew(SVerticalBox)
			+SVerticalBox::Slot().AutoHeight()[Title(TEXT("01     WRITE THE LOOP"),13,Mint)]
			+SVerticalBox::Slot().AutoHeight().Padding(0,9,0,12)
			[Label(TEXT("Type a loop or build one with the tokens below."))]
			+SVerticalBox::Slot().FillHeight(1)
			[
				SAssignNew(Editor, SMultiLineEditableTextBox).Text(FText::FromString(W->Draft()))
				.Font(Face(16,"Mono")).ForegroundColor(Paper).FocusedForegroundColor(Mint)
				.BackgroundColor(FLinearColor(.30f,.48f,.60f)).Padding(FMargin(15)).MaximumLength(BellScript::MaxSource)
				.AutoWrapText(true).RevertTextOnEscape(false).ClearTextSelectionOnFocusLoss(false)
				.OnTextChanged_Lambda([this](const FText& Text){ W->Edit(Text.ToString()); })
			]
			+SVerticalBox::Slot().AutoHeight().Padding(0,10,0,0)
			[
				SNew(SHorizontalBox)
				+SHorizontalBox::Slot().AutoWidth()[Button(TEXT("range(3)"), [this]{ Range(TEXT("3")); })]
				+SHorizontalBox::Slot().AutoWidth().Padding(6,0)[Button(TEXT("range(count)"), [this]{ Range(TEXT("count")); })]
				+SHorizontalBox::Slot().AutoWidth()[Button(TEXT("+ chime"),[this]{ Append(TEXT("cast(\"chime\")")); })]
				+SHorizontalBox::Slot().AutoWidth().Padding(6,0)[Button(TEXT("+ print i"),[this]{ Append(TEXT("print(i)")); })]
			]
			+SVerticalBox::Slot().AutoHeight().Padding(0,11,0,0)
			[SNew(STextBlock).Font(Face(11)).ColorAndOpacity(Dim).WrapTextAt(478)
				.Text_Lambda([this]{ return FText::FromString(FString::Printf(
					TEXT("Python subset    %d / 300     One loop, 4-space indents\nUse i, count, if / else, print and cast(\"chime\")."), W->Draft().Len())); })];

		auto Right = SNew(SVerticalBox)
			+SVerticalBox::Slot().AutoHeight()[Title(Model->SwarmPractice() ? TEXT("02     COUNT THE IMPS") : Model->FieldPractice() ? TEXT("02     CHECK THE CAGE COUNT") : TEXT("02     CHOOSE A BELL COUNT"),13,Mint)]
			+SVerticalBox::Slot().AutoHeight().Padding(0,12,0,0)[Rows]
			+SVerticalBox::Slot().AutoHeight()[SNew(SChimeRow,Model)]
			+SVerticalBox::Slot().AutoHeight()
			[SNew(STextBlock).Font(Face(14,"Bold")).WrapTextAt(410)
				.ColorAndOpacity_Lambda([this]{ return FSlateColor(W->Failed() ? Coral : Paper); })
				.Text_Lambda([this]{ return FText::FromString(W->Status()); })]
			+SVerticalBox::Slot().FillHeight(1).Padding(0,8)
			[SNew(SScrollBox)+SScrollBox::Slot()[SNew(STextBlock).Font(Face(12,"Mono")).WrapTextAt(406)
				.ColorAndOpacity(Mint).Text_Lambda([this]{ return FText::FromString(W->Printed()); })]];

		auto Footer = SNew(SHorizontalBox)
			+SHorizontalBox::Slot().AutoWidth()[Button(TEXT("Run loop"),[this]{ W->Run(); },true)]
			+SHorizontalBox::Slot().AutoWidth().Padding(9,0)[Button(TEXT("Step"),[this]{ W->Run(true); })]
			+SHorizontalBox::Slot().AutoWidth()[Button(TEXT("Cancel"),[this]{ W->Cancel(); })]
			+SHorizontalBox::Slot().FillWidth(1).HAlign(HAlign_Center).VAlign(VAlign_Center)
			[Label(TEXT("Practice is free.    Echo costs 5 mana per pulse."))]
			+SHorizontalBox::Slot().AutoWidth()
			[SNew(SBox).IsEnabled_Lambda([this]{ return W->CanEquip(); })
				[Button(TEXT("Equip Echo"),[this]{ W->Equip(); },true)]];

		ChildSlot
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(FLinearColor(0,.01f,.02f,.68f)).Padding(18)
			[
				SNew(SScaleBox).Stretch(EStretch::ScaleToFit).StretchDirection(EStretchDirection::Both)
				[
					SNew(SBox).WidthOverride(1120).HeightOverride(630)
					[
						SNew(SBorder).BorderImage(White).BorderBackgroundColor(Ink).Padding(32)
						[
							SNew(SVerticalBox)
							+SVerticalBox::Slot().AutoHeight()[Title(TEXT("EMBERFALL    /    SPELLBOOK     +     WORLD PAUSED"),11,BrassTone)]
							+SVerticalBox::Slot().AutoHeight().Padding(0,3,0,20)[Header]
							+SVerticalBox::Slot().FillHeight(1)
							[SNew(SHorizontalBox)
								+SHorizontalBox::Slot().FillWidth(1.16f).Padding(0,0,14,0)
								[SNew(SBorder).BorderImage(White).BorderBackgroundColor(Panel).Padding(24)[Left]]
								+SHorizontalBox::Slot().FillWidth(1)
								[SNew(SBorder).BorderImage(White).BorderBackgroundColor(Panel).Padding(24)[Right]]]
							+SVerticalBox::Slot().AutoHeight().Padding(0,20,0,0)[Footer]
						]
					]
				]
			]
		];
	}

	virtual bool SupportsKeyboardFocus() const override { return true; }
	virtual FReply OnPreviewKeyDown(const FGeometry&, const FKeyEvent& Key) override
	{
		const FKey K = Key.GetKey();
		if (K == EKeys::Escape || K == EKeys::Gamepad_Special_Left || K == EKeys::Gamepad_FaceButton_Right)
		{
			W->Close();
			return FReply::Handled();
		}
		if (K == EKeys::Gamepad_RightShoulder || (Key.IsControlDown() && K == EKeys::Enter))
		{
			W->Run();
			return FReply::Handled();
		}
		return FReply::Unhandled();
	}

	void Replace(const FString& Source)
	{
		if (Source.Len() <= BellScript::MaxSource)
		{
			Editor->SetText(FText::FromString(Source));
			W->Edit(Source);
		}
	}

private:
	FButtonStyle Buttons;
	UBellWorkshop* W = nullptr;
	TSharedPtr<SMultiLineEditableTextBox> Editor;

	void Range(const FString& Limit)
	{
		FString Header, Body;
		W->Draft().Split(TEXT("\n"), &Header, &Body);
		Replace(TEXT("for i in range(") + Limit + TEXT("):\n") + Body);
	}
	void Append(const FString& Action)
	{
		FString Source = W->Draft();
		if (!Source.EndsWith(TEXT("\n"))) Source += TEXT("\n");
		Replace(Source + TEXT("    ") + Action);
	}
	TSharedRef<SWidget> Label(const TCHAR* Text)
	{
		return SNew(STextBlock).Text(FText::FromString(Text)).Font(Face(12)).ColorAndOpacity(Dim);
	}
	TSharedRef<SWidget> Button(const TCHAR* Text, TFunction<void()> Callback, bool Primary = false)
	{
		return SNew(SButton).ButtonStyle(&Buttons).HAlign(HAlign_Center).VAlign(VAlign_Center)
			.ButtonColorAndOpacity(Primary ? Mint : FLinearColor(.06f,.15f,.19f))
			.ContentPadding(FMargin(13,9))
			.OnClicked_Lambda([Fn = MoveTemp(Callback)]{ Fn(); return FReply::Handled(); })
			[SNew(STextBlock).Font(Face(12,"Bold")).Text(FText::FromString(Text)).ColorAndOpacity(Primary ? Ink : Paper)];
	}
};

TSharedRef<SWidget> UBellWorkshop::MakeBook()
{
	return SNew(SLoopBook,this);
}

#if !UE_BUILD_SHIPPING
void UBellWorkshop::TypeFixture(const FString& Text)
{
	StaticCastSharedPtr<SLoopBook>(Book)->Replace(Text);
}
#endif
