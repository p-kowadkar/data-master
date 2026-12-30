#include "TurningArchive.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "BellJournal.h"
#include "StreetKit.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/PointLightComponent.h"

namespace
{
const FName Islands[] = {"Well","Dock","Chimes","Prism","Arena","Vault"};
const FName Bells[] = {"NoteA","NoteB","NoteC","NoteD","NoteE"};
const FName Spans[] = {"WestSpan","EastSpan"};
const TCHAR* Inlay[] = {TEXT("linen"),TEXT("vellum"),TEXT("sparkle"),TEXT("lilac"),TEXT("sun"),TEXT("linen")};
constexpr auto Tube = TEXT("Cylinder");
constexpr auto Ball = TEXT("Sphere");

void Bar(FStreetKit& K,FName G,const TCHAR* Dye,FVector A,FVector B,double Width)
{
	K.Part(G,Dye,(A+B)/2,{(A-B).Size()+.4,Width,Width},TEXT("Cube"),(B-A).Rotation());
}

void Halo(FStreetKit& K,FName G,const TCHAR* Dye,FVector At,FVector U,FVector V,double Width,
	double Begin=0,double Sweep=360)
{
	int N = FMath::CeilToInt(Sweep/10);
	auto Point = [&](int I)
	{
		double A = FMath::DegreesToRadians(Begin+Sweep*I/N);
		return At+U*FMath::Cos(A)+V*FMath::Sin(A);
	};
	for (int I=0; I<N; ++I) Bar(K,G,Dye,Point(I),Point(I+1),Width);
}

void Lamp(FStreetKit& K,FName G,FVector At,FLinearColor Dye)
{
	auto* Light = NewObject<UPointLightComponent>(K.Stage);
	Light->SetupAttachment(K.Groups[G]);
	Light->SetRelativeLocation(At);
	Light->SetLightColor(Dye);
	Light->SetIntensity(3800.f);
	Light->SetAttenuationRadius(820);
	Light->SetCastShadows(false);
	Light->RegisterComponent();
}

void Emblem(FStreetKit& K,FName G,int Room,FVector O,FVector Up,double R)
{
	using namespace AtlasTrial;
	const FVector Y(0,R,0), Z=Up*R;
	const auto* C = Inlay[Room];
	auto Stroke = [&](double A,double B,double X,double H)
	{
		Bar(K,G,C,O+Y*A+Z*B,O+Y*X+Z*H,R*.13);
	};
	if (Room==Loops)
	{
		for (int S : {-1,1})
		{
			Halo(K,G,C,O,Y,Z,.13*R,S==1 ? 15 : 195,140);
			Stroke(-.91*S,.42*S,-.44*S,.56*S);
			Stroke(-.91*S,.42*S,-1.04*S,.92*S);
		}
	}
	else if (Room==Prism)
	{
		Stroke(0,-1,0,0);
		for (int S : {-1,1})
		{
			Stroke(0,0,S*.7,.78);
			Stroke(S*.7,.78,S*.7,.27);
			Stroke(S*.7,.78,S*.2,.78);
		}
	}
	else if (Room==Ward)
	{
		for (int S : {-1,1}) Halo(K,G,C,O+Y*.57*S,Y*.45,Z*.45,.1*R);
	}
	else
	{
		for (int S : {-1,1}) for (int D : {-1,1})
		{
			Stroke(0,S,.25*D,.25*S);
			Stroke(.25*D,.25*S,D,0);
		}
	}
}

void Stacks(FStreetKit& K,FName G,int Side)
{
	FRandomStream Dice(73+Side);
	const TCHAR* Covers[] = {TEXT("iris"),TEXT("bronze"),TEXT("teal"),TEXT("lapis"),TEXT("linen")};
	K.Group(Side<0 ? "LibraryL" : "LibraryR",{160,494.*Side,0},G,Side*72);
	FName Shelf = Side<0 ? "LibraryL" : "LibraryR";
	K.Part(Shelf,TEXT("midnight"),{20,0,205},{58,370,410});
	for (int I=0; I<=5; ++I)
	{
		K.Part(Shelf,TEXT("bronze"),{-12,0,76.*I+23},{50,374,10});
		if (I==5) break;
		for (double Y=-166; Y<164; Y+=18)
		{
			double H = Dice.RandRange(38,64);
			K.Part(Shelf,Covers[Dice.RandRange(0,4)],{-8,Y,76.*I+29+H/2},{39,16,H});
			K.Part(Shelf,TEXT("vellum"),{-28,Y,76.*I+16+H},{2,16,3});
		}
	}
	for (int S : {-1,1}) K.Part(Shelf,TEXT("bronze"),{0,183.*S,208},{68,20,416});
	K.Box(Shelf,{0,0,190},{36,184,190},true);
}
}

USceneComponent* UTurningArchive::Node(FName Name) const { return Groups.FindChecked(Name).Get(); }

void UTurningArchive::Build()
{
	using namespace AtlasTrial;
	Stage = GetWorld()->SpawnActor<AActor>();
	FStreetKit K{Stage,Groups,{}};
	K.Group("Hall",Center(Landing));
	K.Group("Stars",{1100,0,0},"Hall");
	FRandomStream Dice(352);
	// A closed observatory with brass ribs and a second, much deeper field of stars.
	K.Part("Stars",TEXT("midnight"),{0,0,2710},{11100,11100,80},Tube);
	K.Part("Stars",TEXT("midnight"),{0,0,-1100},{11100,11100,100},Tube);
	for (int I=0; I<32; ++I)
	{
		FRotator R(0,I*11.25,0);
		auto Part = [&](const TCHAR* Dye,FVector P,FVector Size){ K.Part("Stars",Dye,R.RotateVector(P),Size,TEXT("Cube"),R); };
		Part(TEXT("midnight"),{4700,0,770},{180,950,4000});
		Part(TEXT("sapphire"),{4560,0,500},{155,152,3200});
		for (int Z : {-360,1180,1340}) Part(TEXT("bronze"),{4470,0,double(Z)},{48,908,24});
		for (int S : {-1,1})
		{
			Part(TEXT("lapis"),{4570,S*226.,120},{90,94,1450});
			Part(TEXT("vellum"),{4510,S*226.,120},{24,8,1450});
		}
		Bar(K,"Stars",TEXT("bronze"),R.RotateVector({4560,0,1370}),R.RotateVector({860,0,2645}),24);
	}
	for (int I=0; I<910; ++I)
	{
		auto A = Dice.FRand()*TWO_PI;
		double R = Dice.RandRange(3050,4400), Z = Dice.RandRange(-870,2350), W = Dice.RandRange(4,15);
		const FVector P(R*FMath::Cos(A),R*FMath::Sin(A),Z);
		K.Part("Stars",I%4 ? TEXT("linen") : TEXT("sun"),P,{W,W,W},Ball);
		if (I%17==0) K.Part("Stars",TEXT("sun"),P,{5,5,W*4});
	}

	for (int I=Landing; I<=Ward; ++I)
	{
		const FName G = Islands[I];
		K.Group(G,Center(I)-Center(Landing),"Hall");
		if (I==Ring) K.Group("Dial",FVector::ZeroVector,G);
		const FName Floor = I==Ring ? FName("Dial") : G;
		K.Part(G,TEXT("sapphire"),{0,0,-460},{830,830,880},Tube);
		for (double Z : {-174.,-99.,-18.}) K.Part(G,TEXT("bronze"),{0,0,Z},{1080+Z,1080+Z,24},Tube);
		K.Part(G,TEXT("lapis"),{0,0,-61},{1040,1040,98},Tube);
		K.Part(G,TEXT("sapphire"),{0,0,-6},{1045,1045,12},Tube);
		for (int J=0; J<4; ++J)
			K.Box(G,{0,0,-27},{473,196,27},true)->SetRelativeRotation(FRotator(0,J*45,0));
		for (double R : {240.,253.,443.,462.})
			Halo(K,Floor,R==443 ? Inlay[I] : TEXT("bronze"),{0,0,.8},{R,0,0},{0,R,0},4);
		for (int J=0; J<48; ++J)
		{
			FRotator R(0,J*7.5,0);
			K.Part(Floor,J%4 ? TEXT("bronze") : Inlay[I],R.RotateVector({410,0,1}),{J%4 ? 25. : 52.,8,2},TEXT("Cube"),R);
		}
		Emblem(K,Floor,I,{0,0,2},{1,0,0},157);
		if (I==Loops || I==Prism)
		{
			Stacks(K,G,I==Loops ? -1 : 1);
			Halo(K,G,TEXT("bronze"),{380,0,265},{0,290,0},{0,0,282},26,0,180);
			Halo(K,G,Inlay[I],{380,0,265},{0,263,0},{0,0,256},5,0,180);
			for (int D : {-1,1})
			{
				K.Part(G,TEXT("bronze"),{380,D*290.,134},{42,42,268},Tube);
				K.Part(G,Inlay[I],{380,D*290.,266},{51,51,51},Ball);
			}
			Emblem(K,G,I,{340,0,382},{0,0,1},97);
			Lamp(K,G,{106,0,259},I==Loops ? FLinearColor(.15,.86,1) : FLinearColor(.69,.32,1));
		}
	}

	auto Bridge = [&](FName G,int A,int B,int Hinge=-1)
	{
		const auto Delta = Center(B)-Center(A);
		const double L = Delta.Size()-860;
		K.Group(G,Center(A)-Center(Landing)+430*Delta.GetSafeNormal(),"Hall",Delta.Rotation().Yaw);
		const int Color = Hinge<0 ? B : A;
		K.Part(G,TEXT("bronze"),{L/2,0,-28},{L,342,43});
		K.Part(G,TEXT("sapphire"),{L/2,0,-8},{L,322,16});
		int N = FMath::CeilToInt(L/100);
		for (int I=0; I<N; ++I)
		{
			double X = L*(I+.5)/N;
			K.Part(G,TEXT("lapis"),{X,0,0},{L/N-5,258,2});
			for (int S : {-1,1})
			{
				K.Part(G,Inlay[Color],{X,143.*S,1},{L/N-7,7,3});
				if (I%3==0)
				{
					K.Part(G,TEXT("bronze"),{X,162.*S,39},{16,16,82});
					K.Part(G,Inlay[Color],{X,162.*S,82},{22,22,25},Ball);
				}
			}
		}
		Emblem(K,G,Color,{212,0,3},{1,0,0},66);
		auto* Deck = K.Box(G,{L/2,0,-20},{L/2,163,20},true);
		if (Hinge>=0)
		{
			Drawbridges.Add(Deck);
			Unfold(Hinge,State().Clears & Bit(A) ? 1 : 0);
		}
	};
	Bridge("Turquoise",Landing,Loops);
	Bridge("Violet",Landing,Prism);
	Bridge("Meridian",Landing,Ring);
	Bridge("Twins",Ring,Ward);
	Bridge(Spans[0],Loops,Ring,0);
	Bridge(Spans[1],Prism,Ring,1);

	for (int D : {-1,1})
	{
		K.Part("Dock",TEXT("bronze"),{0,489.*D,144},{47,47,288},Tube);
		K.Part("Dock",TEXT("sun"),{0,489.*D,295},{61,61,82},Ball);
		K.Part("Chimes",TEXT("bronze"),{280,206.*D,110},{18,18,220},Tube);
		K.Part("Vault",TEXT("bronze"),{260,80.*D,99},{122,122,28},Tube);
		K.Part("Vault",TEXT("midnight"),{260,80.*D,115},{103,103,10},Tube);
		FName Gem = D<0 ? "LeftGem" : "RightGem";
		K.Group(Gem,{260,80.*D,158},"Vault");
		K.Part(Gem,D<0 ? TEXT("lilac") : TEXT("sparkle"),{0,0,0},{64,64,64},TEXT("Cube"),FRotator(45,0,35));
	}
	K.Part("Chimes",TEXT("bronze"),{280,0,221},{27,455,22});
	for (FName G : Bells)
	{
		K.Group(G,{280,0,0},"Chimes");
		K.Part(G,TEXT("vellum"),{0,0,190},{7,7,58},Tube);
		K.Part(G,TEXT("bronze"),{0,0,155},{77,77,82},Ball);
		K.Part(G,TEXT("vellum"),{0,0,134},{85,85,39},Tube);
		K.Part(G,TEXT("bronze"),{0,0,114},{101,101,13},Tube);
		K.Part(G,TEXT("sparkle"),{0,0,95},{22,22,27},Ball);
		Clappers.Add(K.Box(G,{-19,0,129},{31,37,51}));
	}
	for (int I=0; I<3; ++I)
	{
		const double X = 147.+I*115;
		K.Part("Prism",I==0 ? TEXT("teal") : TEXT("iris"),{X,0,2},{109,264,4});
		for (int J=0; J<4+I; ++J)
			K.Part("Prism",TEXT("linen"),{X,(J-(3+I)*.5)*32,5},{54,9,2});
	}
	K.Box("Chimes",{280,0,105},{26,218,105},true)->SetCollisionResponseToChannel(ECC_Visibility,ECR_Ignore);
	K.Part("Vault",TEXT("sapphire"),{260,0,42},{138,330,84});
	K.Box("Vault",{260,0,53},{72,169,53},true);
	Emblem(K,"Vault",Ward,{310,0,346},{0,0,1},142);
	K.Group("Bead",{230,0,253},"Chimes");
	K.Part("Bead",TEXT("sparkle"),{0,0,0},{33,33,33},Ball);
	K.Group("Crystal",{252,0,153},"Prism");
	for (int D : {-1,1}) K.Part("Crystal",TEXT("iris"),{0,0,D*39.},{108,108,80},TEXT("Cone"),FRotator(D<0 ? 180 : 0,0,0));

	// The sentinel watches the path. There is no combat collider on the central walkway.
	K.Group("Orrery",{232,0,543},"Arena");
	for (int I=0; I<3; ++I)
	{
		FVector U(0,221+43*I,0), V(96,I*38,192-I*53);
		Halo(K,"Orrery",I==0 ? TEXT("sun") : TEXT("bronze"),{},U,V,10);
		K.Part("Orrery",TEXT("sun"),I==1 ? -U : U,{38,38,38},Ball);
	}
	K.Part("Orrery",TEXT("bronze"),{0,0,0},{210,210,210},Ball);
	K.Part("Orrery",TEXT("midnight"),{-81,0,0},{89,198,195},Ball);
	Emblem(K,"Orrery",Ring,{-134,0,0},{0,0,1},87);
	K.Group("Eye",{184,0,182},"Arena");
	K.Part("Eye",TEXT("bronze"),{0,0,0},{100,102,121},Ball);
	K.Part("Eye",TEXT("midnight"),{-38,0,0},{40,84,61},Ball);
	K.Part("Eye",TEXT("sun"),{-59,0,0},{9,36,19},Ball);
	for (int S : {-1,1}) for (int I=0; I<3; ++I)
		K.Part("Eye",TEXT("vellum"),{0,S*(69.+I*23),I*14.},{28,18,74},TEXT("Cube"),FRotator(0,0,S*29));
	Lamp(K,"Arena",{145,0,280},FLinearColor(1,.65,.26));
	Lamp(K,"Dock",{200,0,390},FLinearColor(.39,.68,1));
	K.Group("Flow",{0,446,0},"Arena");
	Halo(K,"Flow",TEXT("sparkle"),{0,0,193},{154,0,0},{0,0,158},11,0,180);
	for (int S : {-1,1}) K.Part("Flow",TEXT("sparkle"),{S*154.,0,99},{11,11,198});
	K.Part("Flow",TEXT("ripple"),{0,-81,1},{220,161,4});
	K.Group("Seal",{0,436,0},"Arena");
	for (int S : {-1,1}) K.Part("Seal",TEXT("bronze"),{0,S*117.,153},{44,26,306});
	K.Part("Seal",TEXT("midnight"),{0,0,147},{26,208,294});
	Emblem(K,"Seal",Ring,{-18,0,150},{0,0,1},73);
	Node("Seal")->SetRelativeRotation(FRotator(0,90,0));
	Animate(0);
	UE_LOG(LogAIAtlas,Display,TEXT("M4_HALL pieces=%d batches=%d"),K.Pieces,K.Batches.Num());
}

void UTurningArchive::Unfold(int Index,float Amount)
{
	auto* SpanNode = Node(Spans[Index]);
	auto R = SpanNode->GetRelativeRotation();
	R.Pitch = -78*(1-Amount);
	Span[Index] = Amount;
	auto* Deck = Drawbridges[Index].Get();
	Deck->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	SpanNode->SetRelativeRotation(R);
	if (Amount>=1) Deck->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
}

void UTurningArchive::Animate(float Dt)
{
	using namespace AtlasTrial;
	const auto& S = State();
	Clock += Dt;
	const double Bob = S.Reduced ? 0 : FMath::Sin(Clock*1.7f);
	for (int I=0; I<2; ++I)
	{
		if (Span[I]<1 && (S.Clears & Bit(Loops+I)))
			Unfold(I,S.Reduced ? 1 : FMath::Min(1.f,Span[I]+Dt*1.3f));
		const auto& G = Readings[S.Reading];
		auto* Stone = Node(I ? "RightGem" : "LeftGem");
		Stone->SetRelativeScale3D(FVector(.46+.64*(I ? G.Right : G.Left)));
		Stone->SetRelativeRotation(FRotator(0,Bob*30,0));
	}
	Node("Flow")->SetVisibility(!!(S.Clears & Bit(Ring)),true);
	Node("Seal")->SetRelativeLocation({0,436,(S.Clears & Bit(Ring)) ? -358. : 0.});
	Node("Crystal")->SetRelativeRotation(FRotator(0,S.Reduced ? 0 : Clock*35,0));
	Node("Orrery")->SetRelativeRotation(FRotator(0,Bob*17,Bob*11));
	const int N = Playback>0 && Desk==Loops ? ShowTrace.Input.Count : Next(Loops,S.Practice).Count;
	if (N!=RowSize)
	{
		RowSize=N;
		Touched=0;
		for (int I=0; I<5; ++I)
		{
			auto* Bell = Node(Bells[I]);
			Bell->SetVisibility(I<N,true);
			Bell->SetRelativeLocation({280,(I-(N-1)*.5)*FMath::Min(125.,376./(N-1)),0});
			Bell->SetRelativeScale3D(FVector(FMath::Min(1.,4./N)));
			Clappers[I]->SetCollisionEnabled(I<N ? ECollisionEnabled::QueryOnly : ECollisionEnabled::NoCollision);
		}
	}
	const auto Here = Hero->GetActorLocation()-Center(Prism);
	const int Plate = FMath::Abs(Here.Y)<135 && Here.X>=90 && Here.X<435 ? int((Here.X-90)/115) : -1;
	if (Plate!=OnPlate && Plate>=0)
	{
		const bool Jump = Hero->GetCharacterMovement()->IsFalling();
		Tell(FString::Printf(TEXT("Heat %d     /     %s    %s"),Plate+4,Jump ? TEXT("Jump") : TEXT("Walk"),
			Jump==(Plate>0) ? TEXT("matched") : Plate ? TEXT("needs a jump") : TEXT("needs a walk")),2);
		Sound(.85f+Plate*.18f);
	}
	OnPlate = Plate;
	double Orb = 0, Y = 0, Z = 0;
	int Active = -1;
	if (Playback>0)
	{
		float Period = Rotating ? .25f : S.Reduced ? 1.2f : .62f;
		Playback = FMath::Max(0.f,Playback-Dt/Period);
		const float Beat = ShowTrace.Emitted-Playback;
		int I = FMath::FloorToInt(Beat);
		if (I<ShowTrace.Emitted)
		{
			if (LastSound!=I)
			{
				LastSound = I;
				Sound(Voices[Desk]+.06f*(I%3));
			}
			double T = Beat-I;
			if (Desk==Loops)
			{
				Active = I;
				Orb = S.Reduced ? I*TWO_PI/N : T*TWO_PI;
			}
			else if (Desk==Ring)
			{
				Y = (I-(ShowTrace.Emitted-1)*.5)*51;
				if (ShowTrace.Trace[I]=='J') Z = S.Reduced ? 80 : 115*FMath::Sin(T*PI);
			}
			else if (Desk==Prism) Node("Crystal")->SetRelativeLocation({252,0,ShowTrace.Trace[I]=='J' ? 237. : 153.});
		}
	}
	else Node("Crystal")->SetRelativeLocation({252,0,153});
	for (int I=0; I<RowSize; ++I)
		Node(Bells[I])->SetRelativeLocation({280,(I-(RowSize-1)*.5)*FMath::Min(125.,376./(RowSize-1)),
			(RowSize==5 ? 44. : 0.)+((I==Active || (Touched & (1<<I))) ? 22 : 0)});
	Node("Bead")->SetRelativeLocation({230,174*FMath::Cos(Orb),190+105*FMath::Sin(Orb)});
	Node("Eye")->SetRelativeLocation({184,Y,183+Bob*12+Z});
}

bool UTurningArchive::IsClapper(const FHitResult& Hit) const
{
	return Hit.GetComponent() && Clappers.ContainsByPredicate([&](const auto& Bell){return Bell.Get()==Hit.GetComponent();});
}

bool UTurningArchive::Strike(const FHitResult& Hit)
{
	if (!IsClapper(Hit)) return false;
	for (int I=0; I<RowSize; ++I)
	{
		if (Clappers[I].Get()!=Hit.GetComponent()) continue;
		if (Touched==(1<<RowSize)-1) Touched=0;
		Touched |= 1<<I;
		Sound(.78f+I*.19f);
		Tell(Touched==(1<<RowSize)-1 ? TEXT("Sage    /    One chime for each bell. Try a changing row in the book.") :
			FString::Printf(TEXT("Chime %d of %d    /    Touch each clapper with Spark."),FMath::CountBits(uint32(Touched)),RowSize));
		return true;
	}
	return false;
}
