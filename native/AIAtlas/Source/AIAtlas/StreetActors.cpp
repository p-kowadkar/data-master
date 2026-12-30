#include "EmberStreet.h"
#include "VaultArt.h"
#include "BellJournal.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "Camera/CameraComponent.h"
#include "StreetStory.h"

namespace
{
void Resident(FStreetKit& K, FName Name, FVector At, float Yaw, const TCHAR* Cloth, float Height=1)
{
	const bool Elder = Name=="Sage";
	auto* Person = K.Group(Name,At,"Square",Yaw);
	Person->SetRelativeScale3D(FVector(Height));
	auto Ball = [&](const TCHAR* Color,FVector Center,FVector Size)
	{
		K.Part(Name,Color,Center,Size,TEXT("Sphere"));
	};
	for (double D : {-1.,1.})
	{
		const FName Leg = Name=="Arin" ? FName(D>0 ? TEXT("RightBoot") : TEXT("LeftBoot")) : Name;
		if (Leg!=Name) K.Group(Leg,{0,D*11,57},Name);
		const FVector Hip = Leg!=Name ? FVector::ZeroVector : FVector(0,D*11,57);
		K.Part(Leg,TEXT("ink"),Hip+FVector(0,0,-23),{17,15,47},TEXT("Cylinder"));
		K.Part(Leg,TEXT("umber"),Hip+FVector(0,0,-40),{20,18,25},TEXT("Cylinder"));
		K.Part(Leg,TEXT("brass"),Hip+FVector(0,0,-29),{21,20,4},TEXT("Cylinder"));
		K.Part(Leg,TEXT("umber"),Hip+FVector(6,0,-49),{33,20,15},TEXT("Sphere"));
		Ball(Cloth,{6,D*28,98},{26,24,47});
		Ball(TEXT("peach"),{14,D*29,77},{16,16,21});
		Ball(TEXT("peach"),{3,D*23,142},{12,9,14});
		Ball(TEXT("ink"),{23,D*9,143},{6,5,8});
		Ball(TEXT("light"),{25,D*9,145},{2,2,2});
		K.Part(Name,Elder?TEXT("cream"):TEXT("umber"),{22,D*10,151},{4,12,3},TEXT("Cube"),{0,0,D*10});
	}
	Ball(Cloth,{0,0,92},{53,59,73});
	K.Part(Name,Cloth,{0,0,71},{58,62,47},TEXT("Cylinder"));
	K.Part(Name,TEXT("gold"),{0,0,50},{60,64,5},TEXT("Cylinder"));
	K.Part(Name,TEXT("umber"),{0,0,84},{59,64,12},TEXT("Cylinder"));
	K.Part(Name,TEXT("gold"),{30,0,84},{4,14,14},TEXT("Cube"),{0,0,45});
	Ball(TEXT("cream"),{0,0,121},{59,65,20});
	Ball(TEXT("peach"),{5,0,142},{44,47,48});
	Ball(TEXT("peach"),{27,0,139},{9,9,9});
	const TCHAR* Hair = Elder ? TEXT("cream") : TEXT("umber");
	Ball(Hair,{-8,0,147},{39,52,57});
	Ball(Hair,{3,0,161},{48,54,24});
	if (Elder)
	{
		K.Part(Name,Hair,{21,0,114},{35,40,49},TEXT("Cone"),{180,0,0});
		K.Part(Name,TEXT("teal"),{0,0,172},{84,84,6},TEXT("Cylinder"));
		K.Part(Name,TEXT("teal"),{-6,0,199},{55,55,57},TEXT("Cone"),{-12,0,0});
		K.Part(Name,TEXT("brass"),{0,0,178},{55,55,8},TEXT("Cylinder"));
		K.Part(Name,TEXT("umber"),{20,-33,84},{6,6,168},TEXT("Cylinder"));
		Ball(TEXT("foam"),{20,-33,171},{14,14,22});
	}
	else
	{
		Ball(Hair,{-13,0,172},{32,32,25});
		K.Part(Name,Cloth,{0,0,160},{59,60,7},TEXT("Cylinder"));
		Ball(TEXT("gold"),{24,0,124},{12,12,13});
	}
}

void WetTrail(FStreetKit& K,FName Parent,int Count,double Stride)
{
	for (int I=0; I<Count; ++I)
		for (double Row : {-1.,1.})
		{
			double Y = Row*37 + (I%2 ? 9 : -9);
			double X = Stride*I + Row*8;
			K.Part(Parent,TEXT("canal"),{X,Y,0},{20,12,2},TEXT("Sphere"));
			K.Part(Parent,TEXT("teal"),{X-15,Y,0},{9,10,2},TEXT("Sphere"));
		}
}
}

void UEmberStreet::BuildStreet()
{
	Stage = GetWorld()->SpawnActor<AActor>();
	FStreetKit K{Stage, Groups, {}};
	K.Group("Square",FVector::ZeroVector);
	Market(K);
	Resident(K,"Postman",{-1320,602,0},-66,TEXT("teal"));
	K.Part("Postman",TEXT("vellum"),{29,4,101},{15,47,32});
	Resident(K,"Ringer",{-816,609,0},-115,TEXT("iris"));
	K.Part("Ringer",TEXT("bronze"),{42,0,87},{43,43,27},TEXT("Cylinder"));
	K.Part("Ringer",TEXT("linen"),{42,0,101},{41,41,4},TEXT("Cylinder"));
	K.Group("Clapper",{38,-14,128},"Ringer");
	K.Part("Clapper",TEXT("gold"),{4,0,0},{7,7,58},TEXT("Cylinder"));
	K.Group("Return",{},"Square");
	K.Group("InnBell",{-1060,719,377},"Return")->SetRelativeScale3D(FVector(.55));
	VaultArt::Bell(K,"InnBell");
	for (int D : {-1,1})
	{
		K.Part("Return",TEXT("cedar"),{-1060.+D*130,719,321},{23,23,293});
		for (int I=0; I<7; ++I)
			K.Part("Return",I%2 ? TEXT("iris") : TEXT("sun"),
				{-1060.+D*(126+I*49),707,428.-FMath::Sin(I*PI/6)*87},{30,30,52},TEXT("Sphere"));
	}
	K.Part("Return",TEXT("bronze"),{-1060,719,466},{315,37,29});
	K.Group("Visor",{-1030,776,164},"Return",90);
	K.Part("Visor",TEXT("ink"),{0,0,0},{106,102,106},TEXT("Sphere"));
	for (int D : {-1,1})
	{
		ChannelArt::Rod(K,"Visor",TEXT("lilac"),{-55,0,-1},{-42,D*43.,17},7);
		K.Part("Visor",TEXT("gold"),{0,D*43.,57},{29,29,105},TEXT("Cone"),{0,0,32.*D});
	}
	K.Part("Visor",TEXT("sun"),{-54,0,23},{13,22,22},TEXT("Cube"),{0,0,45});
	Resident(K,"Sage",{-735,282,0},-120,TEXT("teal"));
	Resident(K,"Arin",{-355,610,0},0,TEXT("roof"),.84f);
	Resident(K,"Nia",{-335,395,0},-120,TEXT("canal"),.92f);
	K.Group("Boot",{25,32,92},"Nia");
	K.Group("Toll",{0,0,-24},"Boot");
	K.Part("Toll",TEXT("sun"),{9,0,0},{17,14,4},TEXT("Cube"),{0,45,0});
	K.Part("Boot",TEXT("peach"),{-6,-2,-13},{21,18,17},TEXT("Sphere"));
	K.Part("Boot",TEXT("umber"),{0,0,0},{22,20,34},TEXT("Cylinder"));
	K.Part("Boot",TEXT("stone"),{7,0,-14},{34,22,16},TEXT("Sphere"));
	K.Part("Boot",TEXT("brass"),{0,0,15.5},{24,22,6},TEXT("Cylinder"));

	K.Group("Post",{-584,246,0},"Square");
	K.Part("Post",TEXT("umber"),{0,0,112},{12,12,224},TEXT("Cylinder"));
	K.Part("Post",TEXT("umber"),{0,-31,220},{12,76,10});
	for (int Z : {22,90,210,228}) K.Part("Post",TEXT("brass"),{0,0,double(Z)},{18,18,14},TEXT("Cylinder"));
	K.Part("Post",TEXT("ink"),{0,-58,201},{46,46,26},TEXT("Cone"));
	K.Part("Post",TEXT("brass"),{0,-58,147},{39,39,7},TEXT("Cylinder"));
	for (double X : {-13.,13.}) K.Part("Post",TEXT("brass"),{X,-58,168},{3,4,41});
	K.Group("Flame",{0,-58,168},"Post");
	K.Part("Flame",TEXT("light"),{0,0,0},{27,27,40},TEXT("Sphere"));
	Wick = K.Box("Post",{0,-58,174},{21,21,30});
	K.Group("Magic",{-725,253,160},"Square");
	K.Part("Magic",TEXT("foam"),{0,0,0},{12,12,12},TEXT("Sphere"));

	K.Group("Tracks",{-260,-50,1.5},"Square",-90);
	WetTrail(K,"Tracks",11,46);
	K.Group("Sluice",{730,-1210,-240},"Square");
	for (double X : {-108.,108.}) K.Part("Sluice",TEXT("brass"),{X,0,88},{24,22,176});
	K.Part("Sluice",TEXT("umber"),{0,0,176},{246,30,21});
	K.Group("Gate",{0,0,0},"Sluice");
	for (int I=-4; I<=4; ++I) K.Part("Gate",TEXT("ink"),{I*22.,0,82},{9,10,165});
	for (int I=0; I<8; ++I)
	{
		const double A=I*PI/4;
		K.Part("Sluice",TEXT("gold"),{42*FMath::Cos(A),20,103+42*FMath::Sin(A)},{37,9,9},TEXT("Cube"),{I*45.-90,0,0});
	}
	K.Group("Wet",{0,-64,0},"Sluice");
	K.Part("Wet",TEXT("foam"),{0,0,6},{190,112,3});
	K.Group("Footway",{-80,174,2},"Wet");
	WetTrail(K,"Footway",13,51);

	K.Group("Chain",{1440,580,514},"Square");
	for (int I=0; I<6; ++I)
	{
		K.Part("Chain",TEXT("brass"),{I*29.,0,0},{48,29,21},TEXT("Sphere"));
		K.Part("Chain",TEXT("ink"),{I*29.,0,5},{31,19,19},TEXT("Sphere"));
	}
	K.Part("Chain",TEXT("light"),{0,0,14},{7,25,25},TEXT("Cube"),{0,0,45});
	K.Group("Moon",{0,0,102},"Square");
	K.Part("Moon",TEXT("foam"),{0,0,0},{83,83,2},TEXT("Cylinder"));
	K.Part("Moon",TEXT("canal"),{16,0,2},{66,66,2},TEXT("Cylinder"));
	K.Group("Seal",{0,0,121},"Square");
	for (int I : {0,45}) K.Part("Seal",TEXT("light"),{0,0,-13},{149,7,5},TEXT("Cube"),{0,double(I),0});
	K.Group("Imp",{-80,10,160},"Square",180);
	K.Part("Imp",TEXT("ink"),{0,0,0},{73,81,77},TEXT("Sphere"));
	for (double D : {-1.,1.})
	{
		K.Part("Imp",TEXT("red"),{4,D*27,38},{22,22,42},TEXT("Cone"),{0,0,18*D});
		K.Part("Imp",TEXT("light"),{32,D*14,3},{14,15,8},TEXT("Sphere"),{0,0,25*D});
		K.Part("Imp",TEXT("ink"),{-10,D*47,-3},{15,42,19},TEXT("Sphere"),{0,0,30*D});
	}
	K.Group("Rune",{-80,10,246},"Square");
	K.Part("Rune",TEXT("gold"),{0,0,0},{6,29,29});
	K.Part("Rune",TEXT("ink"),{0,0,0},{8,15,15});
	K.Group("Wisp",{0,0,0},"Square");
	K.Part("Wisp",TEXT("foam"),{0,0,0},{24,24,27},TEXT("Sphere"));
	for (double D : {-1.,1.})
	{
		K.Part("Wisp",TEXT("light"),{0,D*15,9},{8,20,10},TEXT("Sphere"),{0,0,42*D});
		K.Part("Wisp",TEXT("ink"),{-11,D*4,1},{4,4,7},TEXT("Sphere"));
	}
	for (int I=1; I<5; ++I) K.Part("Wisp",TEXT("foam"),{I*9.,0,-I*5.},FVector(11.-2*I),TEXT("Sphere"));
	UE_LOG(LogAIAtlas, Display, TEXT("M3_KIT pieces=%d batches=%d groups=%d"),K.Pieces,K.Batches.Num(),Groups.Num());
}

void UEmberStreet::Animate(float Dt)
{
	using namespace Street;
	const int32 S = Flags();
	if (Journal->Page->Archive.Restored)
	{
		Group("InnBell")->SetRelativeRotation(FRotator(0,0,8*FMath::Sin(Time*2)));
		Group("Clapper")->SetRelativeRotation(FRotator(49*FMath::Sin(Time*4),0,0));
	}
	if (!(S & Missing))
	{
		const double X = -310 + 1040*FMath::Min(1.f, Time/4.3f);
		const double Z = FMath::Clamp(FMath::CeilToDouble((X+200)/60),0.,15.)*24;
		Group("Arin")->SetWorldLocation(FVector(X,915,Z));
		const double Swing = X<730 ? 32*FMath::Sin(Time*13) : 0;
		Group("LeftBoot")->SetRelativeRotation(FRotator(Swing,0,0));
		Group("RightBoot")->SetRelativeRotation(FRotator(-Swing,0,0));
	}
	// Both pairs keep moving after the bell. Wrap beneath the lip at the drain.
	if (S & Missing) Group("Tracks")->SetWorldLocation(FVector(-260,-50-FMath::Fmod(Time*36,46.f),1.5));
	// Keep the near lamp out of the shoulder camera without changing collision or the saved wick.
	auto* Post = Group("Post");
	const FVector Eye = Hero->GetFollowCamera()->GetComponentLocation();
	const FVector Player = Hero->GetActorLocation();
	const FVector Axis = Post->GetComponentLocation()+FVector(0,-29,0);
	const bool Occluded = !Hero->FirstPerson() && FMath::PointDistToSegment(Axis,
		FVector(Eye.X,Eye.Y,0),FVector(Player.X,Player.Y,0)) < 92;
	if (bLampHidden != Occluded)
	{
		bLampHidden = Occluded;
		Post->SetHiddenInGame(Occluded,true);
	}
	Show("Magic",Demo>0);
	if (Demo>0) Group("Magic")->SetWorldLocation(FMath::Lerp(FVector(-774,282,173),FVector(-584,188,168),
		1.-FMath::Min(1.,double(Demo))));
	Group("Moon")->SetWorldLocation(FVector(29*FMath::Sin(Time),55*FMath::Cos(Time),102));
	Show("Moon",FMath::Fmod(Time,3.8f)>.23f);
	if ((S & Missing) && !(S & Voice))
	{
		const FVector Destination = S & Roof ? FVector(2360,835,855) : FVector(-57,0,163);
		const FVector Spot = FMath::VInterpTo(Group("Imp")->GetComponentLocation(),Destination,Dt,3);
		Group("Imp")->SetWorldLocation(Spot+FVector(0,0,Dt*38*FMath::Sin(Time*4)));
		Group("Rune")->SetWorldLocation(Spot+FVector(0,0,82));
	}
	if (S & Following)
	{
		const auto Look = Hero->GetControlRotation();
		const auto Side = FRotator(0,Look.Yaw,0);
		const FVector Goal = Hinted ? FVector(730,-1135,-64) :
			Hero->GetActorLocation()+Side.RotateVector(FVector(88,-70,71+10*FMath::Sin(Time*3)));
		auto* Wisp = Group("Wisp");
		Wisp->SetWorldLocationAndRotation(FMath::VInterpTo(Wisp->GetComponentLocation(),Goal,Dt,6),Side);
	}
	Show("Burst",Flare>.01f && Flare<1.28f);
	Group("Seller")->SetRelativeLocation(FVector(31,62,Flare>.25f ? -65 : 0));
	if (Flare>0) Group("Burst")->SetRelativeScale3D(FVector(FMath::Max(.01f,(1.3f-Flare)*1.35f)));
}
