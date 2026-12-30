#include "TurningArchive.h"
#include "TrapVault.h"
#include "AIAtlasCharacter.h"
#include "AIAtlas.h"
#include "BellJournal.h"
#include "BellWorkshop.h"
#include "GameFramework/PlayerController.h"
#include "Async/Async.h"
#include <atomic>

struct FArchiveJob
{
	uint64 Id;
	int Room, First, Width;
	bool Commit;
	FString Source;
	AtlasTrial::Report Result;
	AtlasTrial::Forecast Prediction;
	std::atomic<bool> Done{false};
};

FString& UTurningArchive::Source() const
{
	auto& S = State();
	return Desk==AtlasTrial::Loops ? S.Bells : Desk==AtlasTrial::Prism ? S.Strip : S.Steps;
}

int UTurningArchive::FirstRow() const
{
	return Desk==AtlasTrial::Ring ? State().Variant : State().Practice;
}

FString UTurningArchive::RowText() const
{
	using namespace AtlasTrial;
	const auto R = Next(Desk,FirstRow());
	if (Desk==Loops) return FString::Printf(TEXT("First row     count = %d     /     Ring once for each bell. The row will change."),R.Count);
	if (Desk==Prism) return FString::Printf(TEXT("First plate     heat = %d     /     Walk below 5. Jump at 5 and above."),R.Limit);
	return FString::Printf(TEXT("Next trial     count = %d     /     limit = %d     /     Start at step 0."),R.Count,R.Limit);
}

FString UTurningArchive::PreviousText() const
{
	const auto& S = State();
	if (!S.Remedy) return {};
	const auto Prefix = FString::Printf(TEXT("Last trial    count %d, limit %d    /    "),S.MissCount,S.MissLimit);
	if (S.Remedy==AtlasTrial::Loops)
		return Prefix+FString::Printf(TEXT("Got %d steps. Step %d was %s."),S.Emitted,S.MissIndex,
			S.Emitted<S.MissCount ? TEXT("missing") : TEXT("extra"));
	return Prefix+FString::Printf(TEXT("Step %d needed %s. You chose %s."),S.MissIndex,
		S.MissIndex>=S.MissLimit ? TEXT("jump") : TEXT("walk"),S.MissJump ? TEXT("jump") : TEXT("walk"));
}

bool UTurningArchive::VaultDesk() const
{
	return Hero->VaultFight && Hero->VaultFight->Active() && State().Beat==Vault::Bench;
}

FString UTurningArchive::WardText() const
{
	if (VaultDesk())
	{
		const auto& S=State();
		const auto G=AtlasTrial::Readings[S.Pair];
		FString Text=FString::Printf(TEXT("FAULT    %d / 2       LEFT    %.2f         RIGHT    %.2f\n\nHidden units    %d     /     %s\n"),
			S.Forecasts,G.Left,G.Right,S.Width,S.Width ? TEXT("tanh layer") : TEXT("linear ward"));
		if (S.BadPair>=0)
		{
			const auto Last=AtlasTrial::Readings[S.BadPair];
			Text+=FString::Printf(TEXT("Review    %.2f   /   %.2f    was %s.  Compare the new reading.\n"),
				Last.Left,Last.Right,Last.Trap ? TEXT("a trap") : TEXT("safe"));
		}
		if (!Trained) return Text+TEXT("\nTrain a ward that reads all eight examples, then commit your forecast.");
		return Text+FString::Printf(TEXT("\nTrap score    %.3f    /    Model says %s    /    %d of 8 correct"),
			Model.Score[S.Pair],Model.Score[S.Pair]>=.5 ? TEXT("TRAP") : TEXT("SAFE"),Model.Correct);
	}
	const int N = State().Reading;
	const auto G = AtlasTrial::Readings[N];
	FString Text = FString::Printf(TEXT("ROW   %02d / 08          LEFT   %.2f          RIGHT   %.2f\n\nHidden units     %d     /     %s\n\n"),
		N+1,G.Left,G.Right,State().Width,State().Width ? TEXT("tanh layer") : TEXT("linear ward"));
	if (!Trained) return Text+TEXT("Train to read this pair. Try more than one width.");
	return Text+FString::Printf(TEXT("Trap score     %.3f          Forecast     %s          Correct     %d / 8\n\nActual plate     %s     /     Choose your action below."),
		Model.Score[N],Model.Score[N]>=.5 ? TEXT("TRAP") : TEXT("SAFE"),Model.Correct,G.Trap ? TEXT("TRAP") : TEXT("SAFE"));
}

void UTurningArchive::Cancel()
{
	Job.Reset();
	++Request;
	LastRun = {};
	Problem = false;
	Feedback = TEXT("Stopped. You can edit or leave.");
}

void UTurningArchive::Edit(FString Text)
{
	Text.ReplaceInline(TEXT("\r\n"),TEXT("\n"));
	if (!Sheet || Desk==AtlasTrial::Ward || Text==Source()) return;
	Cancel();
	if (Text.Len()>BellScript::MaxSource) { Problem=true; Feedback=TEXT("Shorten the draft to 300 characters."); return; }
	Source() = MoveTemp(Text);
	Feedback = TEXT("Draft changed. Preview to check the effects.");
}

void UTurningArchive::Run(bool Commit)
{
	if (!Sheet || Job) return;
	auto Work = MakeShared<FArchiveJob,ESPMode::ThreadSafe>();
	Work->Id = ++Request;
	Work->Room = Desk;
	Work->First = FirstRow();
	Work->Source = Source();
	Work->Width = State().Width;
	Work->Commit = Commit;
	Job = Work;
	Deadline = FPlatformTime::Seconds()+5;
	Problem = false;
	Feedback = TEXT("Observing the mechanism...");
	if (Commit && Desk==AtlasTrial::Ring && !Store())
	{
		Cancel();
		Feedback = TEXT("Cannot save the trial. Preview or leave freely.");
		Problem = true;
		return;
	}
	Async(EAsyncExecution::ThreadPool,[Work]
	{
		if (Work->Room==AtlasTrial::Ward) Work->Prediction = AtlasTrial::Train(Work->Width);
		else
		{
			FTCHARToUTF8 Bytes(*Work->Source,Work->Source.Len());
			Work->Result = AtlasTrial::Check(Work->Room,{Bytes.Get(),static_cast<size_t>(Bytes.Length())},Work->First);
		}
		Work->Done.store(true);
	});
}

bool UTurningArchive::Poll(float)
{
	if (!Job) return true;
	if (Job->Id!=Request || Job->Room!=Desk || Job->Source!=Source() || Job->First!=FirstRow() ||
		Job->Width!=State().Width || FPlatformTime::Seconds()>=Deadline)
	{
		Cancel();
		Problem = true;
		Feedback = TEXT("Stale or late result discarded. Try again here.");
		UE_LOG(LogAIAtlas,Display,TEXT("M4_TECHNICAL discarded request"));
		return true;
	}
	if (!Job->Done.load()) return true;
	auto Work = MoveTemp(Job);
	if (Desk==AtlasTrial::Ward)
	{
		Model = Work->Prediction;
		Trained = true;
		Feedback = TEXT("Read both gems. Only one lit means a trap.");
	}
	else Resolve(Work->Result,Work->Commit);
	return true;
}

void UTurningArchive::Resolve(const AtlasTrial::Report& R,bool Commit)
{
	using namespace AtlasTrial;
	LastRun = R;
	auto& S = State();
	Problem = R.Status!=Outcome::Pass;
	UE_LOG(LogAIAtlas,Display,TEXT("M4_RESULT room=%d commit=%d result=%d count=%d limit=%d step=%d emitted=%d"),
		Desk,Commit,int(R.Status),R.Input.Count,R.Input.Limit,R.Index,R.Emitted);
	if (R.Status==Outcome::Invalid)
	{
		Feedback = FString::Printf(TEXT("Line %d     %s"),R.Line,ANSI_TO_TCHAR(R.Error ? R.Error : "Check this draft."));
		return;
	}
	if (R.Status==Outcome::Pass)
	{
		if (!Commit) { Feedback = TEXT("All rows match in preview. Submit when ready."); return; }
		bool FirstClear = !(S.Clears & Bit(Desk));
		S.Clears |= Bit(Desk);
		if (Desk==Ring)
		{
			S.Remedy = 0;
			S.Variant = (S.Variant+1)%6;
			Feedback = FirstClear ? TEXT("Six rows matched. The aqueduct seal opens.") : TEXT("Six matched again. The seal is already open.");
		}
		else
		{
			Feedback = TEXT("Every row matched. Take the short bridge to the ring and edit your trial there.");
		}
		if (!Store()) Feedback += TEXT("   Session only.");
		Sound(1.64f);
		return;
	}
	if (R.Status==Outcome::Length)
		Feedback = FString::Printf(TEXT("Count %d     /     Got %d. Step %d is %s."),R.Input.Count,R.Emitted,
			R.Index,R.Emitted<R.Input.Count ? TEXT("missing") : TEXT("extra"));
	else if (Desk==Prism)
		Feedback = FString::Printf(TEXT("Heat %d     /     Expected %s."),R.Input.Limit,R.Input.Limit>=5 ? TEXT("jump") : TEXT("walk"));
	else
		Feedback = FString::Printf(TEXT("Count %d, limit %d     /     Step %d should be %s."),R.Input.Count,R.Input.Limit,
			R.Index,R.Index>=R.Input.Limit ? TEXT("jump") : TEXT("walk"));
	if (!Commit || Desk!=Ring) return;

	const auto Before = S;
	S.Remedy = R.Status==Outcome::Length ? Loops : Prism;
	S.MissCount=R.Input.Count;
	S.MissLimit=R.Input.Limit;
	S.MissIndex=R.Index;
	S.Emitted=R.Emitted;
	S.MissJump=R.Trace[R.Index]=='J';
	// The next opening example differs from both the last opening and the actual failed probe.
	do { S.Variant = (S.Variant+1)%6; }
	while (Demands[S.Variant].Count==S.MissCount && Demands[S.Variant].Limit==S.MissLimit);
	do { S.Practice = (S.Practice+1)%6; }
	while ((S.Remedy==Loops && Next(Loops,S.Practice).Count==S.MissCount) ||
		(S.Remedy==Prism && Next(Prism,S.Practice).Limit==S.MissLimit));
	Close(false);
	if (!Travel(S.Remedy,true)) S = Before;
	else if (Rotating)
	{
		ShowTrace=R;
		LastSound=-1;
		Playback=R.Emitted;
	}
}

void UTurningArchive::Decide(bool Trap)
{
	if (Desk!=AtlasTrial::Ward || Job) return;
	if (!Trained) { Feedback=TEXT("Train the ward first."); return; }
	if (VaultDesk()) { Hero->VaultFight->Forecast(Trap); return; }
	auto& S = State();
	const int N = S.Reading;
	const bool Match = Trap==AtlasTrial::Readings[N].Trap;
	Problem = !Match || Model.Correct!=8;
	if (!Problem) S.Clears |= AtlasTrial::Bit(Desk);
	Feedback = FString::Printf(TEXT("Row %d   /   You chose %s. %s"),N+1,Trap ? TEXT("trap") : TEXT("safe"),
		!Match ? TEXT("Compare the two lights and try again.") :
		Problem ? TEXT("Right move. Try another width to fix the ward.") : TEXT("Ward attuned. Try another pair."));
	if (Match) S.Reading = (N+1)%8;
	if (!Store()) Feedback += TEXT("   Session only.");
}

void UTurningArchive::Replay(bool Ghost)
{
	using namespace AtlasTrial;
	if (Job || Desk==Ward) return;
	if (!Ghost && LastRun.Status==Outcome::Invalid)
	{
		Feedback=TEXT("Preview a runnable spell first, or choose Sage.");
		return;
	}
	ShowTrace = LastRun;
	if (Ghost)
	{
		ShowTrace = {};
		ShowTrace.Input = Next(Desk,FirstRow());
		const auto R = ShowTrace.Input;
		ShowTrace.Emitted = R.Count;
		for (int I=0; I<R.Count; ++I) ShowTrace.Trace[I] = Desk==Loops ? 'o' :
			(Desk==Prism ? R.Limit>=5 : I>=R.Limit) ? 'J' : 'W';
	}
	const FString Line = Ghost ? TEXT("Sage    /    Watch the expected steps.") : Feedback;
	Close();
	LastSound = -1;
	Playback = ShowTrace.Emitted;
	Tell(Line,FMath::Max(4.f,Playback*1.3f));
}

void UTurningArchive::CarryEcho()
{
	if (Desk!=AtlasTrial::Loops || Job) return;
	if (LastRun.Status!=AtlasTrial::Outcome::Pass || !(State().Clears & AtlasTrial::Bit(Desk)))
	{
		Feedback = TEXT("Test this loop before equipping it.");
		return;
	}
	auto* Workshop = Hero->GetController()->FindComponentByClass<UBellWorkshop>();
	if (Workshop && Workshop->EquipFromArchive(Source()))
		Feedback = Store() ? TEXT("Echo equipped. Your street draft is unchanged.") : TEXT("Echo equipped for this session.");
	else Feedback = TEXT("Check the spell against one to six bells before equipping.");
}
