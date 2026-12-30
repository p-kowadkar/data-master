#include "TrapVault.h"
#include "AIAtlasCharacter.h"
#include "Aqueduct.h"
#include "BellJournal.h"
#include "VaultArt.h"

void UTrapVault::Armour(FStreetKit& K)
{
	using namespace VaultArt;
	const FName G="General";
	K.Group(G,{},"Vault");
	const auto Metal=TEXT("ink");
	const auto Gold=TEXT("gold");
	K.Part(G,Metal,{0,0,489},{360,532,557},Orb);
	K.Part(G,Brass,{0,0,268},{365,475,62},Drum);
	K.Part(G,Wall,{0,0,160},{420,533,247},Horn);
	for (int D : {-1,1})
	{
		// Overlapping tassets, breastplate and articulated gauntlets.
		for (int I=0; I<4; ++I)
		{
			const double Y=D*(84.+I*22);
			const FRotator R(0,D*12.,-D*23.);
			K.Part(G,Brass,{-95,Y,377.+I*71},{184,249,102},Orb,R);
			K.Part(G,Metal,{-109,Y,389.+I*71},{187,244,91},Orb,R);
			K.Part(G,Brass,{-164+I*31.,D*(87.+I*52),146},{113,109,231},TEXT("Cube"),{-19,0,D*18.});
			K.Part(G,Wall,{-178+I*31.,D*(87.+I*52),156},{105,91,220},TEXT("Cube"),{-19,0,D*18.});
		}
		K.Part(G,Metal,{0,D*215.,72},{234,203,198},Orb);
		K.Part(G,Gold,{-39,D*210.,19},{285,229,43},Orb);
		K.Part(G,Metal,{4,D*311.,603},{342,358,345},Orb);
		K.Part(G,Brass,{-7,D*315.,565},{366,371,111},Orb);
		K.Part(G,Purple,{34,D*308.,423},{207,243,373},Orb);
		for (int I=0; I<3; ++I)
			K.Part(G,Gold,{-12.+I*56,D*(306.+51*I),786.-21*I},{69,76,236},Horn,{0,0,D*(16.+I*18)});
		for (int I=0; I<5; ++I)
		{
			const FVector P(-74.-I*58,D*(367.+19*I),D<0 ? 599.+I*8 : 536.-I*25);
			K.Part(G,Brass,P,{173,219,230},Orb);
			K.Part(G,Metal,P+FVector(-12,0,9),{189,208,215},Orb);
		}
		for (int I=-2; I<=2; ++I)
		{
			const FVector P(-412,D*(448.+I*41),D<0 ? 609. : 389.);
			K.Part(G,Gold,P,{144,48,57},Orb);
			K.Part(G,Metal,P+FVector(-55,0,-24),{74,48,72},Orb);
		}
		K.Part(G,Gold,{-29,D*104.,877},{81,88,297},Horn,{12,0,D*28.});
		K.Part(G,Brass,{-34,D*148.,925},{94,97,321},Horn,{-15,0,D*43.});
		K.Part(G,Brass,{-36,D*108.,765},{166,63,239},Orb);
	}
	K.Part(G,Gold,{-219,0,540},{43,124,124},TEXT("Cube"),{0,0,45});
	K.Part(G,Purple,{-242,0,540},{45,95,95},TEXT("Cube"),{0,0,45});
	K.Part(G,Brass,{-78,0,780},{251,241,251},Orb);
	K.Part(G,Metal,{-106,0,761},{222,211,231},Orb);
	for (int D : {-1,1})
	{
		Rod(K,G,Gold,{-206,0,794},{-158,D*125.,862},26);
		Rod(K,G,Light,{-222,0,762},{-179,D*88.,797},19);
		Rod(K,G,Gold,{-199,0,710},{-173,D*88.,742},10);
		Rod(K,G,Gold,{-196,0,805},{-163,D*55.,962},26);
	}
	K.Part(G,Gold,{-201,0,855},{59,67,153},Horn);
	K.Part(G,Light,{-217,0,841},{27,34,34},TEXT("Cube"),{0,0,45});
	K.Group("Aegis",{},G);
	for (int R : {536,557}) Ring(K,"Aegis",Purple,{-485,0,488},{0,double(R),0},{0,0,double(R)},18,44);
	for (int D : {-1,1})
	{
		const int Side=D>0;
		FName Clamp=Clamps[Side];
		const auto P=Anchor(Side);
		K.Group(Clamp,P,"Vault");
		K.Part(Clamp,Brass,{0,0,-65},{135,135,128},Drum);
		K.Part(Clamp,Fire,{0,0,42},{106,106,106},TEXT("Cube"),{0,0,45});
		Ring(K,Clamp,Gold,{0,0,42},{0,114,0},{0,0,114},24,16);
		Anchors.Add(K.Box(Clamp,{0,0,22},{83,109,125}));
		for (int I=0; I<13; ++I)
		{
			const FVector O=FMath::Lerp(FVector(0,0,65),FVector(1720,D*407.,626)-P,I/12.);
			Ring(K,Clamp,Gold,O,{31,0,33},I%2 ? FVector(0,17,0) : FVector(-12,0,12),9,10);
		}
	}
	K.Group("Bell",{},"Vault");
	Bell(K,"Bell");
	BellBox=K.Box("Bell",{0,0,4},{102,106,112});
	K.Group("Leash",{},"Vault");
	for (int I=0; I<22; ++I)
		Ring(K,"Leash",I%3 ? Brass : Gold,{18.+I*46,0,0},{32,0,0},I%2 ? FVector(0,21,0) : FVector(0,0,21),10,10);
	K.Group("Shadow",{},"Vault");
	K.Part("Shadow",Wall,{0,0,9},{281,281,3},Drum);
	Ring(K,"Shadow",Fire,{0,0,14},{132,0,0},{0,132,0},12,28);
	K.Group("Arc",{},"Vault");
	for (int I=-27; I<=27; ++I)
	{
		const FRotator R(0,I*2.85,0);
		for (double Radius : {1930.,2070.})
			K.Part("Arc",I%2 ? Fire : TEXT("flame"),R.RotateVector({-Radius,0,11}),{19,92,7},TEXT("Cube"),R);
	}
	K.Group("Sweep",{},"Vault");
	K.Part("Sweep",Fire,{-1020,0,19},{2090,30,7});
	K.Group("Pulse",{},"Vault");
	Ring(K,"Pulse",Azure,{0,0,0},{800,0,0},{0,800,0},19,35);
}

void UTrapVault::Layout()
{
	using namespace VaultArt;
	const auto& S=Page();
	const bool Closed=S.Beat<Vault::Crossing;
	Barrier->SetRelativeLocation({Closed ? 1723. : 2700.,0,370});
	Barrier->SetCollisionResponseToAllChannels(ECR_Ignore);
	Barrier->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);
	Barrier->SetCollisionEnabled(S.Beat!=Vault::Crossing ? ECollisionEnabled::QueryOnly : ECollisionEnabled::NoCollision);
	Node("Seal")->SetVisibility(Closed,true);
	Node("Desk")->SetVisibility(S.Beat==Vault::Bench,true);
	Node("Bridge")->SetVisibility(S.Beat<=Vault::Bench,true);
	Node("Basin")->SetVisibility(S.Beat==Vault::Chains,true);
	for (int R=0; R<3; ++R)
		for (int Lane=-1; Lane<=1; ++Lane)
		{
			auto* Tile=Node(Plate(R,Lane));
			Tile->SetRelativeLocation({Vault::Start+(R+.5)*Vault::Pitch,(S.Rematch ? -Lane : Lane)*Vault::Pitch,0});
			Tile->SetVisibility(S.Beat>=Vault::Bench,true);
		}
	for (int Side=0; Side<=1; ++Side)
	{
		const bool Enabled=S.Beat==Vault::Chains && !(S.Anchors & (1<<Side));
		Node(Clamps[Side])->SetVisibility(Enabled,true);
		Anchors[Side]->SetCollisionEnabled(Enabled ? ECollisionEnabled::QueryOnly : ECollisionEnabled::NoCollision);
	}
	Node("Aegis")->SetVisibility(S.Beat==Vault::Chains,true);
}

void UTrapVault::Pose()
{
	const auto& S=Page();
	const bool Done=S.Beat==Vault::Victory;
	const bool Last=S.Beat==Vault::LastSwing;
	const bool Attacking=Last || S.Beat==Vault::Swing;
	const bool Wind=Attacking && Action==Move::Wind;
	const bool Sweeping=Attacking && Action==Move::Sweep;
	const double Reach=Last ? .474 : 1.;
	const double Rock=S.Reduced ? 0 : FMath::Sin(Time*2)*6;
	Node("General")->SetRelativeLocationAndRotation({Pivot(),0,Done ? -210 : Rock},FRotator(Done ? 32 : 0,Wind ? -10.+20*Timer/Duration : 0,0));
	if (S.Beat==Vault::Bench)
	{
		const double Drop=S.Reduced ? 1 : FMath::SmoothStep(0.,1.15,double(Time));
		Node("Bridge")->SetRelativeLocation({0,0,-1440*Drop*Drop});
	}
	else Node("Bridge")->SetRelativeLocation(FVector::ZeroVector);
	const FVector Load=BellAt();
	Node("Bell")->SetRelativeLocation(Load);
	BellBox->SetCollisionEnabled(Attacking ? ECollisionEnabled::QueryOnly : ECollisionEnabled::NoCollision);
	const FVector From=Node("General")->GetComponentTransform().TransformPosition({-442,-448,609})-Field->Origin();
	const FVector D=Load+FVector(0,0,148)-From;
	Node("Leash")->SetVisibility(!Done,true);
	Node("Leash")->SetRelativeLocationAndRotation(From,D.Rotation());
	Node("Leash")->SetRelativeScale3D({D.Size()/1016.,1,1});
	Node("Shadow")->SetVisibility(Attacking,true);
	Node("Shadow")->SetRelativeLocation({Load.X,Load.Y,0});
	Node("Arc")->SetVisibility(Wind || Sweeping,true);
	Node("Arc")->SetRelativeLocation({Pivot(),0,0});
	Node("Arc")->SetRelativeScale3D({Reach,Reach,1});
	Node("Sweep")->SetVisibility(Sweeping,true);
	Node("Sweep")->SetRelativeLocationAndRotation({Pivot(),0,0},FRotator(0,Sweeping ? (.5-Timer/Duration)*2.8*180/PI : 0,0));
	Node("Sweep")->SetRelativeScale3D({Reach,1,1});
	Node("Pulse")->SetVisibility(Shock>0,true);
	Node("Pulse")->SetRelativeLocation(Field->Player());
	Node("Pulse")->SetRelativeScale3D(FVector(2.-Shock*3.3));
}
