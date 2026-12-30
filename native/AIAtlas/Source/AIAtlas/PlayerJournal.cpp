#include "AtlasFolio.h"
#include "AIAtlasCharacter.h"
#include "BellJournal.h"
#include "VaultRules.h"
#include "StreetStory.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"

static FString ButtonName(FKey Key)
{
	if (Key==EKeys::LeftMouseButton) return TEXT("LMB");
	if (Key==EKeys::RightMouseButton) return TEXT("RMB");
	if (Key==EKeys::Gamepad_LeftTrigger) return TEXT("LT");
	if (Key==EKeys::Gamepad_RightTrigger) return TEXT("RT");
	if (Key==EKeys::Gamepad_LeftShoulder) return TEXT("LB");
	if (Key==EKeys::Gamepad_RightShoulder) return TEXT("RB");
	if (Key==EKeys::Gamepad_LeftThumbstick) return TEXT("L3");
	if (Key==EKeys::Gamepad_RightThumbstick) return TEXT("R3");
	if (Key==EKeys::Gamepad_FaceButton_Bottom) return TEXT("South");
	if (Key==EKeys::Gamepad_FaceButton_Top) return TEXT("North");
	if (Key==EKeys::Gamepad_FaceButton_Left) return TEXT("West");
	if (Key==EKeys::Gamepad_FaceButton_Right) return TEXT("East");
	if (Key==EKeys::Gamepad_Special_Left) return TEXT("View");
	if (Key==EKeys::Gamepad_Special_Right) return TEXT("Menu");
	if (Key==EKeys::Gamepad_DPad_Up) return TEXT("D-up");
	if (Key==EKeys::Gamepad_DPad_Down) return TEXT("D-down");
	if (Key==EKeys::Escape) return TEXT("Esc");
	if (Key==EKeys::SpaceBar) return TEXT("Space");
	if (Key==EKeys::LeftControl) return TEXT("Ctrl");
	if (Key==EKeys::LeftShift) return TEXT("Shift");
	return Key.GetDisplayName(true).ToString();
}

FString UAtlasFolio::Legend(FString Text) const
{
	if (!Journal) return Text;
	Text.ReplaceInline(TEXT("LMB or RT"),TEXT("LMB"));
	// Resolve complete action names before substituting any swapped keys.
	const TCHAR* Tokens[]={TEXT("X"),TEXT("V"),TEXT("Space"),TEXT("Shift"),TEXT("Ctrl"),TEXT("LMB"),TEXT("RMB"),
		TEXT("Tab"),TEXT("Q"),TEXT("E"),TEXT("R"),TEXT("F"),TEXT("G"),TEXT("Esc")};
	const TCHAR* Pairs[]={TEXT("West"),TEXT("R3"),TEXT("South"),TEXT("L3"),TEXT("East"),TEXT("RT"),TEXT("LT"),
		TEXT("View"),TEXT("LB"),TEXT("RB"),TEXT("Up"),TEXT("North"),TEXT("D-pad down"),TEXT("Menu")};
	for (int I=0;I<14;++I)
	{
		const FString Pattern=FString(Tokens[I])+TEXT("  /  ")+Pairs[I];
		Text.ReplaceInline(*Pattern,Tokens[I],ESearchCase::CaseSensitive);
		Text.ReplaceInline(*Pattern.Replace(TEXT("  /  "),TEXT(" / ")),Tokens[I],ESearchCase::CaseSensitive);
	}
	FString Result;
	for (int Start=0;Start<Text.Len();)
	{
		int End=Start;
		while (End<Text.Len() && FChar::IsAlnum(Text[End])) ++End;
		if (Start==End) { Result.AppendChar(Text[Start++]); continue; }
		FString Word=Text.Mid(Start,End-Start);
		for (int I=0;I<14;++I)
			if (Word.Equals(Tokens[I],ESearchCase::CaseSensitive)) { Word=ButtonName(Assigned[2*I+int(Pad)]); break; }
		Result+=Word;
		Start=End;
	}
	return Result;
}

FString UAtlasFolio::Objective() const
{
	using namespace AtlasTrial;
	const auto& A=Journal->Page->Archive;
	const auto S=Journal->Page->StreetFlags;
	if (A.Pending>=0) return TEXT("Ride the lift");
	if (A.Here==Arena)
	{
		const TCHAR* Goals[]={TEXT("Turn the bell against him"),TEXT("Break both chains"),TEXT("Train the ward"),
			TEXT("Cross the fault"),TEXT("Survive the final swing"),TEXT("Return the bell")};
		return Goals[A.Beat];
	}
	if (A.Here==VaultGate) return TEXT("Face the bell thief");
	if (A.Here==Bank) return TEXT("Reach the violet arch");
	if (A.Here!=Town) return A.Clears&Bit(Ring) ? TEXT("Find the blue arch") :
		A.Remedy==Loops ? TEXT("Revisit the bell count") : A.Remedy==Prism ? TEXT("Revisit the boundary") : TEXT("Meet the sentinel");
	if (A.Restored) return Journal->Page->SawStamp ? TEXT("At dawn, Bellwood") : TEXT("Find Nia by the inn");
	return !(S&Street::Missing) ? TEXT("Meet Arin at the well") : !(S&Street::Routes) ? TEXT("Follow the missing boy") :
		S&Street::Visited ? TEXT("Descend the well lift") : TEXT("Inspect the well seal");
}

FString UAtlasFolio::Detail() const
{
	using namespace AtlasTrial;
	const auto& A=Journal->Page->Archive;
	const auto S=Journal->Page->StreetFlags;
	if (A.Here==Arena)
	{
		const TCHAR* Clues[]={
			TEXT("Cover behind a blue diamond or dodge the sweep. Spark the fallen bell twice. Mix tactics to charge Resonance."),
			TEXT("Pull the two anchors by hand or scatter the imps with Echo or Arc and shoot the glowing links."),
			TEXT("Use the blue desk. Adjust the hidden units. Train and read both gems before committing. Two forecasts open the path."),
			TEXT("Follow solid rims through every row. Spikes mark a split. A fall keeps your forecasts."),
			TEXT("Move and dodge when the sweep reaches the diamond. Aim Spark at the bell when it lands."),
			TEXT("Take the lift home. Look inside the visor on the counter and speak to Nia.")};
		return Clues[A.Beat];
	}
	if (A.Here>=Bank) return TEXT("Climb the lantern stairs for a dry route. To free the courier, turn the wheel and cast a tested Echo at both rows of locks.");
	if (A.Here!=Town)
	{
		if (A.Clears&Bit(Ring)) return TEXT("The seal is open on the right of the amber ring. The opposite side leads to an optional ward bench.");
		if (A.Remedy) return TEXT("Compare the previous miss with this input. Test the workshop rows to open a short bridge back. Change your trial draft there.");
		return TEXT("Go straight to the amber star. Try loops on the left or the prism on the right. At the ring, print one move per step from zero.");
	}
	if (A.Restored) return Journal->Page->SawStamp ? TEXT("Arin passed the toll gate. The bell is home, but his flute is silent. Revisit the workshops or return for a mirrored duel.") :
		TEXT("At the striped stall, check the visor and the mark on Arin's boot. Nia is waiting by the well.");
	if (!(S&Street::Missing)) return TEXT("Cross the square to the well. Visit Sage by the lamp, try the bell rack, or climb the kitchen stair under the red banner.");
	if (!(S&Street::Routes)) return TEXT("Speak the inscription at the well, ring the tower from the roof or raise the sluice below the street. Any one can open the seal.");
	return S&Street::Visited ? Legend(TEXT("Stand beside the well and use E to descend. The same lift brings you home from the Archive.")) :
		Legend(TEXT("Return to the star at the well. Press X to open the seal, then E to descend."));
}

int UAtlasFolio::Rows() const
{
	switch (Menu)
	{
	case Cover: case Rest: return 7;
	case Options: return 12;
	case Keyboard: return Actions.Num()+2;
	case Controller: return 16;
	case Slots: return 4;
	case Finale: case Leave: return 2;
	default: return 1;
	}
}

FString UAtlasFolio::Row(int I) const
{
	if (I<0 || I>=Rows()) return {};
	if (Menu==Cover || Menu==Rest)
	{
		const TCHAR* Choices[]={TEXT("Resume"),TEXT("Field journal"),TEXT("Settings"),TEXT("Keyboard & mouse"),
			TEXT("Controller"),TEXT("Journeys"),TEXT("Save and quit")};
		if (I==0 && Title) return Journal->Page->Sequence ? TEXT("Continue") : TEXT("Begin journey");
		if (I==5 && !Title) return TEXT("Save checkpoint");
		if (I==6 && Title) return TEXT("Quit");
		return Choices[I];
	}
	if (Menu==Leave) return I ? TEXT("Leave without saving") : TEXT("Go back");
	if (Menu==Finale) return I ? TEXT("Save and quit") : TEXT("Keep exploring");
	if (I==Rows()-1) return TEXT("Back");
	if (Menu==Slots)
	{
		const bool Here=I==Journal->ActiveProfile;
		bool Used=Here && Journal->Page->Sequence;
		for (int N=0;N<2 && !Used;++N)
			Used=UGameplayStatics::DoesSaveGameExist(I ? FString::Printf(TEXT("AtlasJourney%d_%d"),I+1,N) :
				FString::Printf(TEXT("AtlasBells%d"),N),0);
		return FString::Printf(TEXT("%02d     %s%s"),I+1,Used ? TEXT("Continue") : TEXT("New journey"),Here ? TEXT("     /   Selected") : TEXT(""));
	}
	if (Menu==Controller || Menu==Keyboard)
	{
		if (I==Rows()-2) return TEXT("Restore defaults");
		return Actions[I]+TEXT("      /      ")+(Capture && Cursor==I ? TEXT("Press a key") : ButtonName(Assigned[I*2+int(Menu==Controller)]));
	}
	auto Percent=[](int N){return FString::FromInt(N)+TEXT("%");};
	const FString Labels[]={
		FString(TEXT("Music      /      "))+Percent(Music),FString(TEXT("Effects      /      "))+Percent(FX),
		FString(TEXT("Camera field      /      "))+FString::FromInt(Fov),FString(TEXT("Mouse      /      "))+Percent(Mouse),
		FString(TEXT("Stick      /      "))+Percent(Stick),ToggleAim ? TEXT("Focus      /      Toggle") : TEXT("Focus      /      Hold"),
		Invert ? TEXT("Vertical look      /      Inverted") : TEXT("Vertical look      /      Normal"),
		Reduced ? TEXT("Motion      /      Reduced") : TEXT("Motion      /      Full"),
		Large ? TEXT("Captions      /      Large") : TEXT("Captions      /      Standard"),
		Low ? TEXT("Graphics      /      Low") : TEXT("Graphics      /      Medium"),
		Guide ? TEXT("Objective      /      Show") : TEXT("Objective      /      Hide")};
	return Labels[I];
}

void UAtlasFolio::Choose(int I,int Direction)
{
	if (!Visible() || I<0 || I>=Rows() || Capture) return;
	Cursor=I;
	First=FMath::Clamp(First,Cursor-8,Cursor);
	if (Menu==Leave || Menu==Finale)
	{
		if (!I) { if (Menu==Leave) Open(Rest); else Resume(); return; }
	}
	else if (Menu==Cover || Menu==Rest)
	{
		if (!I) { Resume(); return; }
		if (I==5 && !Title)
		{
			Notice=Journal->Write() ? TEXT("Saved at the last safe landing.") : TEXT("Save failed. Keep playing or try again.");
			return;
		}
		if (I<6) { const Page Pages[]={Cover,Notes,Options,Keyboard,Controller,Slots}; Open(Pages[I]); return; }
	}
	else if (I==Rows()-1) { Open(Title ? Cover : Rest); return; }
	else if (Menu==Slots)
	{
		if (I==Journal->ActiveProfile) { Resume(); return; }
		Resume();
		Journal->Select(I);
		Journal->SkipTitle=true;
		UGameplayStatics::OpenLevel(this,TEXT("/Game/Atlas/Maps/L_Emberfall"));
		return;
	}
	else if (Menu==Controller || Menu==Keyboard)
	{
		if (I==Rows()-2)
		{
			for (int N=int(Menu==Controller);N<Assigned.Num();N+=2) Assigned[N]=Original[N];
			Settings(false);
			Notice=TEXT("Default controls restored.");
		}
		else { Capture=true; Notice=TEXT("Press a button. Esc or Menu cancels."); }
		return;
	}
	else if (Menu==Options)
	{
		auto Step=[Direction](int& Value,int N,int Min,int Max)
		{
			Value+=Direction*N;
			if (Value>Max) Value=Min;
			else if (Value<Min) Value=Max;
		};
		switch (I)
		{
		case 0: Step(Music,10,0,100); Soundtrack(); break;
		case 1: Step(FX,10,0,100); break;
		case 2: Step(Fov,5,75,105); break;
		case 3: Step(Mouse,25,25,200); break;
		case 4: Step(Stick,25,25,200); break;
		case 5: ToggleAim=!ToggleAim; break;
		case 6: Invert=!Invert; break;
		case 7: Reduced=!Reduced; Journal->Page->Archive.Reduced=Reduced; break;
		case 8: Large=!Large; break;
		case 9: Low=!Low; Apply(); break;
		case 10: Guide=!Guide; break;
		}
		Settings(false);
		return;
	}
	if (!Title && Menu!=Leave && !Journal->Write()) { Open(Leave); return; }
	UKismetSystemLibrary::QuitGame(this,PC(),EQuitPreference::Quit,false);
}
