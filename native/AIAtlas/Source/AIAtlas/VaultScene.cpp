#include "TrapVault.h"
#include "AIAtlas.h"
#include "BellJournal.h"
#include "TurningArchive.h"
#include "VaultArt.h"

void UTrapVault::Build()
{
	Stage=GetWorld()->SpawnActor<AActor>();
	FStreetKit K{Stage,Parts,{}};
	K.Group("Vault",UTurningArchive::Center(AtlasTrial::Arena));
	Chamber(K);
	Slabs(K);
	Armour(K);
	UE_LOG(LogAIAtlas,Display,TEXT("M6_KIT pieces=%d batches=%d"),K.Pieces,K.Batches.Num());
}

void UTrapVault::Chamber(FStreetKit& K)
{
	using namespace VaultArt;
	const FName G="Vault";
	const auto Stone=TEXT("basalt");
	auto Floor=[&](double X,double Width,double Span)
	{
		K.Box(G,{X,0,-89},{Width*.5,Span*.5,89},true);
		K.Part(G,Wall,{X,0,-98},{Width,Span,192});
		const int N=FMath::RoundToInt(Width/170);
		const int M=FMath::RoundToInt(Span/180);
		for (int I=0; I<N; ++I)
			for (int J=0; J<M; ++J)
				K.Part(G,(I+J)%3 ? Stone : Wall,{X-Width*.5+(I+.5)*Width/N,-Span*.5+(J+.5)*Span/M,-8},
					{Width/N-4,Span/M-4,18});
		for (double Y : {Span*.5-15,15-Span*.5})
			K.Part(G,Brass,{X,Y,3},{Width,21,6});
	};
	Floor(555,2310,2000);
	Floor(3265,950,1420);
	Barrier=K.Box(G,{1723,0,370},{13,1070,420},true);
	K.Group("Seal",{1700,0,0},G);
	for (int I=-12; I<=12; ++I)
		K.Part("Seal",Purple,{0,I*82.,61},{13,13,129},Horn);
	K.Group("Basin",{},G);
	K.Part("Basin",TEXT("torrent"),{1200,0,4},{1000,840,5});
	for (int I=0; I<13; ++I) K.Part("Basin",TEXT("ripple"),{730.+I*77,301*FMath::Sin(I*4.),8},{87,8,3},Orb);
	K.Part(G,Wall,{2000,0,-1390},{8200,5800,185});
	K.Part(G,TEXT("coal"),{2000,0,-1220},{7800,5600,40});
	for (int I=0; I<110; ++I)
		K.Part(G,I%2 ? Fire : TEXT("flame"),{1840+FMath::Cos(I*5.7)*870,1570*FMath::Sin(I*2.),-1050.+I*7},{7,8,24},Orb);
	for (double X : {-1300.,5020.}) K.Part(G,Wall,{X,0,340},{180,5200,3600});
	K.Part(G,Wall,{1840,0,2090},{7200,5600,135});
	for (int D : {-1,1})
	{
		K.Part(G,Wall,{1870,2210.*D,260},{6420,120,3270});
		for (int I=0; I<7; ++I)
		{
			const double X=I*910.-780;
			const double Y=D*1790.;
			K.Part(G,Stone,{X,Y,400},{280,280,3080},Drum);
			for (double Z : {11.,152.,1000.,1190.,1580.})
				K.Part(G,Brass,{X,Y,Z},{322,322,53},Drum);
			for (int T=0; T<16; ++T)
			{
				auto P=[&](int J){return FVector(X+455-455*FMath::Cos(PI*J/16),Y,1050+610*FMath::Sin(PI*J/16));};
				Rod(K,G,Stone,P(T),P(T+1),179);
				Rod(K,G,Brass,P(T)+FVector(0,-99.*D,0),P(T+1)+FVector(0,-99.*D,0),12);
			}
			const FVector W(X+455,D*2030.,730);
			K.Part(G,Purple,W,{474,65,1010});
			K.Part(G,Purple,W+FVector(0,0,478),{475,67,490},Orb);
			for (int J=-1; J<=1; ++J)
				K.Part(G,Wall,W+FVector(J*125.,-D*40.,39),{18,26,1110});
			for (int J=-2; J<=2; ++J)
				K.Part(G,Brass,W+FVector(0,-D*40.,200.*J),{480,27,15});
			Ring(K,G,Light,W+FVector(0,-D*58.,129),{172,0,0},{0,0,172},14,28);
			K.Part(G,Fire,W+FVector(0,-D*62.,129),{88,29,88},TEXT("Cube"),{45,0,0});
			K.Part(G,Brass,{X,D*1530.,347},{193,193,68},Drum);
			K.Part(G,Fire,{X,D*1530.,438},{100,100,229},Horn);
			if (I%2) Glow(K,G,{X,Y*.71,680},FLinearColor(.57,.24,1),96000,1980);
		}
		// Only the two fluted columns intercept a sweep. Other pillars stand beyond the deck.
		const FVector P(595,D*574.,0);
		K.Box(G,P+FVector(0,0,247),{86,95,247},true);
		K.Part(G,Stone,P+FVector(0,0,250),{169,188,505});
		for (double Z : {33.,364.,495.})
			K.Part(G,Brass,P+FVector(0,0,Z),{187,196,36});
		K.Part(G,Azure,P+FVector(-89,0,242),{13,72,72},TEXT("Cube"),{0,0,45});
		K.Part(G,Light,P+FVector(0,0,572),{81,81,147},Horn);
		// Suspended chains on the rear wall frame the general.
		for (int I=0; I<27; ++I)
		{
			const FVector O(4400,D*(690.+I*28),115.+I*70);
			Ring(K,G,Brass,O,I%2 ? FVector(29,0,0) : FVector(0,29,0),{0,D*17.,52},12,10);
		}
	}
	for (double X : {185.,1910.,3530.})
		Glow(K,G,{X,0,830},FLinearColor(1,.74,.61),139000,1930);
	Glow(K,G,{2240,0,-424},FLinearColor(1,.16,.025),99000,1200);
	for (double R : {753.,813.,994.})
		Ring(K,G,R==813 ? Light : Brass,{4820,0,668},{0,R,0},{0,0,R},32,64);
	for (int I=0; I<24; ++I)
	{
		const auto R=FRotator(0,0,15*I);
		K.Part(G,I%2 ? Purple : Fire,FVector(4790,0,668)+R.RotateVector({0,0,905}),{59,24,130},TEXT("Cube"),R);
	}
}

void UTrapVault::Slabs(FStreetKit& K)
{
	using namespace VaultArt;
	K.Group("Bridge",{},"Vault");
	for (int I=0; I<9; ++I)
		K.Part("Bridge",Wall,{1820.+I*149,0,-67},{147,1810,130});
	K.Group("Desk",{1470,-215,0},"Vault");
	K.Part("Desk",Brass,{0,0,52},{123,123,103},Drum);
	K.Part("Desk",Wall,{0,0,119},{103,150,29},TEXT("Cube"),{17,0,0});
	for (int D : {-1,1})
		K.Part("Desk",Azure,{0,D*36.,166},{41,41,41},TEXT("Cube"),{45,0,45});
	for (int R=0; R<3; ++R)
		for (int Lane=-1; Lane<=1; ++Lane)
		{
			const auto G=Plate(R,Lane);
			K.Group(G,{Vault::Start+(R+.5)*Vault::Pitch,Lane*Vault::Pitch,0},"Vault");
			K.Box(G,{0,0,-46},{178,178,46},true);
			K.Part(G,Brass,{0,0,-80},{344,344,39});
			K.Part(G,Wall,{0,0,-35},{345,345,71});
			const auto Gem=AtlasTrial::Readings[Vault::Reading(R,Lane,false)];
			for (int D : {-1,1})
			{
				for (bool Across : {false,true})
				{
					auto Pos=[&](double T){ return FVector(Across ? D*163. : T,Across ? T : D*163.,5); };
					if (!Gem.Trap) Rod(K,G,Azure,Pos(-166),Pos(166),10);
					else for (int S : {-1,1}) Rod(K,G,TEXT("flame"),Pos(S*45),Pos(S*151),16);
				}
				const bool Lit=(D<0 ? Gem.Left : Gem.Right)>.5;
				K.Part(G,Brass,{0,63.*D,7},{87,87,11},TEXT("Cube"),{0,45,0});
				K.Part(G,Lit ? Fire : TEXT("ink"),{0,63.*D,16},{68,68,19},TEXT("Cube"),{0,45,0});
				if (Lit) K.Part(G,Fire,{0,63.*D,38},{58,58,67},Horn);
				if (Gem.Trap)
					for (int J=-1; J<=1; ++J) K.Part(G,TEXT("flame"),{D*119.,J*84.,29},{25,25,64},Horn);
			}
		}
}
