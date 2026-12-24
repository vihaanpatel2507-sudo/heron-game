// Repaints a picture as brush strokes an SVG can hold. Each pass looks at what is still wrong, lays strokes along the grain of the
// picture where they fix the most, and gives them the colour that corrects it. Reads raw RGB floats and a weight map, writes strokes as JSON lines.
// paint W H target.raw weight.raw passes.txt out.txt [alpha.raw]
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float x0,y0,x1,y1,r,g,b,gain;int col;}St;
static int W,H;static float *T,*C,*Wt,*L,*gx,*gy,*Al;static unsigned char *occ;
static float clampf(float x,float a,float b){return x<a?a:x>b?b:x;}
static int cmp(const void*a,const void*b){float d=((St*)b)->gain-((St*)a)->gain;return d>0?1:d<0?-1:0;}
// How much of a pixel a soft-edged stroke covers.
static inline float cover(const St*s,float w,float soft,float px,float py){float dx=s->x1-s->x0,dy=s->y1-s->y0,q=dx*dx+dy*dy,t=q>0?clampf(((px-s->x0)*dx+(py-s->y0)*dy)/q,0,1):0;float ex=px-s->x0-dx*t,ey=py-s->y0-dy*t,d=sqrtf(ex*ex+ey*ey);float f=clampf((w*.5f+soft-d)/(2*soft),0,1);return f*f*(3-2*f);}
static void box(const St*s,float m,int*a,int*b,int*c,int*d){float x0=fminf(s->x0,s->x1)-m,x1=fmaxf(s->x0,s->x1)+m,y0=fminf(s->y0,s->y1)-m,y1=fmaxf(s->y0,s->y1)+m;*a=x0<0?0:(int)x0;*b=x1>W-1?W-1:(int)x1;*c=y0<0?0:(int)y0;*d=y1>H-1?H-1:(int)y1;}
// Best colour for a stroke of opacity op, and what it would gain.
static float fitc(St*s,float w,float soft,float op){int a,b,c,d;box(s,w*.5f+soft,&a,&b,&c,&d);double q=0,r[3]={0,0,0};for(int y=c;y<=d;y++)for(int x=a;x<=b;x++){float k=cover(s,w,soft,x+.5f,y+.5f)*op;if(k<=0)continue;int i=y*W+x;float g=Wt[i];q+=g*k*k;for(int e=0;e<3;e++)r[e]+=g*k*(T[i*3+e]-C[i*3+e]*(1-k));}
 if(q<=0)return 0;s->r=clampf(r[0]/q,0,1);s->g=clampf(r[1]/q,0,1);s->b=clampf(r[2]/q,0,1);double gain=0;for(int y=c;y<=d;y++)for(int x=a;x<=b;x++){float k=cover(s,w,soft,x+.5f,y+.5f)*op;if(k<=0)continue;int i=y*W+x;float g=Wt[i],m[3]={s->r,s->g,s->b};static const float lw[3]={.9f,1.5f,.6f};for(int e=0;e<3;e++){float o=T[i*3+e]-C[i*3+e],n=T[i*3+e]-(C[i*3+e]*(1-k)+m[e]*k);gain+=lw[e]*g*(o*o-n*n);}}return gain;}
static void put(const St*s,float w,float soft,float op){int a,b,c,d;box(s,w*.5f+soft,&a,&b,&c,&d);float m[3]={s->r,s->g,s->b};for(int y=c;y<=d;y++)for(int x=a;x<=b;x++){float k=cover(s,w,soft,x+.5f,y+.5f)*op;if(k<=0)continue;int i=(y*W+x)*3;for(int e=0;e<3;e++)C[i+e]+=(m[e]-C[i+e])*k;}}
static void blur(float*s,float*t,float sg){int R=(int)(sg*2.5f+1);float k[256],z=0;for(int i=-R;i<=R;i++)z+=k[i+R]=expf(-i*i/(2*sg*sg));for(int i=0;i<=2*R;i++)k[i]/=z;for(int y=0;y<H;y++)for(int x=0;x<W;x++){float v=0;for(int i=-R;i<=R;i++){int u=x+i;u=u<0?0:u>=W?W-1:u;v+=k[i+R]*s[y*W+u];}t[y*W+x]=v;}for(int x=0;x<W;x++)for(int y=0;y<H;y++){float v=0;for(int i=-R;i<=R;i++){int u=y+i;u=u<0?0:u>=H?H-1:u;v+=k[i+R]*t[u*W+x];}s[y*W+x]=v;}}
int main(int n,char**v){W=atoi(v[1]);H=atoi(v[2]);int N=W*H;T=malloc(N*12);C=malloc(N*12);Wt=malloc(N*4);L=malloc(N*4);gx=malloc(N*4);gy=malloc(N*4);occ=malloc(N);FILE*f=fopen(v[3],"rb");if(fread(T,12,N,f)!=(size_t)N)return 2;fclose(f);f=fopen(v[4],"rb");if(fread(Wt,4,N,f)!=(size_t)N)return 3;fclose(f);
 double m[3]={0,0,0};for(int i=0;i<N;i++)for(int e=0;e<3;e++)m[e]+=T[i*3+e];FILE*o=fopen(v[6],"w");for(int e=0;e<3;e++)m[e]/=N;if(n>7){f=fopen(v[7],"rb");if(fread(C,12,N,f)!=(size_t)N)return 4;fclose(f);}else{for(int i=0;i<N;i++)for(int e=0;e<3;e++)C[i*3+e]=m[e];fprintf(o,"B %.4f %.4f %.4f\n",m[0],m[1],m[2]);}
 float *J=malloc(N*4),*A=malloc(N*4),*B=malloc(N*4),*D=malloc(N*4);FILE*p=fopen(v[5],"r");float w,soft,op,lmax,sig;int want,pal;int pass=0;St*S=malloc(sizeof(St)*2000000);
 // each line: width softness opacity longest grain-size how-many palette
 while(fscanf(p,"%f %f %f %f %f %d %d",&w,&soft,&op,&lmax,&sig,&want,&pal)==7){
  // the grain: which way the picture runs here
  for(int i=0;i<N;i++)L[i]=.3f*T[i*3]+.6f*T[i*3+1]+.1f*T[i*3+2];if(sig>.6f)blur(L,J,sig*.6f);for(int y=0;y<H;y++)for(int x=0;x<W;x++){int a=x>0?x-1:x,b=x<W-1?x+1:x,c=y>0?y-1:y,d=y<H-1?y+1:y;float gX=L[y*W+b]-L[y*W+a],gY=L[d*W+x]-L[c*W+x];A[y*W+x]=gX*gX;B[y*W+x]=gY*gY;D[y*W+x]=gX*gY;}blur(A,J,sig);blur(B,J,sig);blur(D,J,sig);
  float cell=fmaxf(1.f,w*.42f);int m2=0;for(float cy=cell*.5f;cy<H;cy+=cell)for(float cx=cell*.5f;cx<W;cx+=cell){int hh=(int)(cx*7.13f+cy*13.7f);float jx=((hh*73%97)/97.f-.5f)*cell*.8f,jy=((hh*41%89)/89.f-.5f)*cell*.8f;float X=clampf(cx+jx,0,W-1),Y=clampf(cy+jy,0,H-1);int i=(int)Y*W+(int)X;float er=0;for(int e=0;e<3;e++)er+=fabsf(T[i*3+e]-C[i*3+e]);if(er*Wt[i]<.018f||Wt[i]<=0)continue;
   float th=.5f*atan2f(2*D[i],A[i]-B[i])+1.5708f,coh=sqrtf((A[i]-B[i])*(A[i]-B[i])+4*D[i]*D[i])/(A[i]+B[i]+1e-7f);St best;best.gain=0;for(int q=0;q<4;q++){float l=q==0?0:lmax*(q==1?.35f:q==2?.7f:1.f)*(.45f+.55f*coh);if(q&&l<w*.35f)continue;St s={X-cosf(th)*l*.5f,Y-sinf(th)*l*.5f,X+cosf(th)*l*.5f,Y+sinf(th)*l*.5f};s.gain=fitc(&s,w,soft,op);float cost=q?1.32f:1.f;s.gain/=cost;if(s.gain>best.gain)best=s;}if(best.gain>0&&m2<2000000)S[m2++]=best;}
  qsort(S,m2,sizeof(St),cmp);memset(occ,0,N);int k=0;for(int i=0;i<m2&&k<want;i++){St s=S[i];// keep strokes of one pass from piling up, so their order does not matter
   float dx=s.x1-s.x0,dy=s.y1-s.y0,l=sqrtf(dx*dx+dy*dy);int nn=(int)(l/(w*.4f))+1,hit=0,tot=0;for(int j=0;j<=nn;j++){int x=(int)clampf(s.x0+dx*j/nn,0,W-1),y=(int)clampf(s.y0+dy*j/nn,0,H-1);tot++;hit+=occ[y*W+x];}if(hit*3>tot)continue;float g=fitc(&s,w,soft,op);if(g<=0)continue;s.gain=g;int a,b,c,d;box(&s,w*.40f,&a,&b,&c,&d);for(int y=c;y<=d;y++)for(int x=a;x<=b;x++)if(cover(&s,w*.80f,.3f,x+.5f,y+.5f)>.5f)occ[y*W+x]=1;S[k++]=s;}
  // a small palette for the pass, by k-means
  if(k==0){fprintf(o,"P %g %g %g 0\n",w,soft,op);continue;}int K=pal<k?pal:k;float *pc=malloc(K*12);for(int i=0;i<K;i++){St*s=&S[(long)i*k/K];pc[i*3]=s->r;pc[i*3+1]=s->g;pc[i*3+2]=s->b;}for(int it=0;it<14;it++){double*q=calloc(K*4,8);for(int i=0;i<k;i++){float bd=9;int bi=0;for(int j=0;j<K;j++){float a=S[i].r-pc[j*3],b=S[i].g-pc[j*3+1],c=S[i].b-pc[j*3+2],d=a*a*.9f+b*b*1.5f+c*c*.6f;if(d<bd){bd=d;bi=j;}}S[i].col=bi;q[bi*4]+=S[i].r;q[bi*4+1]+=S[i].g;q[bi*4+2]+=S[i].b;q[bi*4+3]++;}for(int j=0;j<K;j++)if(q[j*4+3]>0)for(int e=0;e<3;e++)pc[j*3+e]=q[j*4+e]/q[j*4+3];free(q);}
  fprintf(o,"P %g %g %g %d\n",w,soft,op,k);for(int j=0;j<K;j++)for(int i=0;i<k;i++)if(S[i].col==j){S[i].r=roundf(pc[j*3]*255)/255;S[i].g=roundf(pc[j*3+1]*255)/255;S[i].b=roundf(pc[j*3+2]*255)/255;put(&S[i],w,soft,op);fprintf(o,"%d %d %d %.1f %.1f %.1f %.1f\n",(int)(S[i].r*255+.5f),(int)(S[i].g*255+.5f),(int)(S[i].b*255+.5f),S[i].x0,S[i].y0,S[i].x1,S[i].y1);}free(pc);
  double e=0,ws=0;for(int i=0;i<N;i++){for(int c=0;c<3;c++){float d=T[i*3+c]-C[i*3+c];e+=d*d;}ws++;}fprintf(stderr,"pass %d w%.1f: %d strokes, psnr %.2f\n",pass++,w,k,-10*log10(e/(3*ws)));}
 fclose(o);if(n>8){f=fopen(v[8],"wb");fwrite(C,12,N,f);fclose(f);}return 0;}
