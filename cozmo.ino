// Cozmo de bancada com LLM: olhos animados, humor, e respostas faladas/escritas.
// Dados reais (hora, clima, cripto) vem de fontes proprias; o modelo so conversa.
#include <WiFi.h>
#include <WebServer.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_SSD1306.h>
#include <time.h>
#include <ESP32Servo.h>
#include <Preferences.h>
#include <SHA2Builder.h>
#include <base64.h>
#include <mqtt_client.h>
#include <esp_crt_bundle.h>

#define PIN_G   26
#define PIN_Y   33
#define PIN_R   32
#define SPK     25
#define BTN     27          // chave tactil entre o pino e o GND = "carinho"
#define MIC     15          // KY-037 saida DIGITAL DO
#define MIC_DEBOUNCE 250
#define SSD_ADDR 0x3C

#include "secrets.h"   // copie secrets.example.h e preencha

// Modelo do Gemini (caixa de texto e conversa por voz). Pode ser trocado no secrets.h.
#ifndef GEMINI_MODEL
#define GEMINI_MODEL "gemini-3.8-flash"
#endif
// usados, nesta ordem, se o principal estiver lotado (429/5xx) ou nao responder
#define GEMINI_RESERVA  "gemini-3.1-flash-lite"
#define GEMINI_RESERVA2 "gemini-3.5-flash-lite"
#define VOZ_AGENTE     "flux-miguel-pt"          // voz brasileira do Deepgram; outras: flux-bruno-pt, flux-leandro-pt

// Luz e ventilador CozyLife: a placa fala direto com eles na rede de casa, sem nuvem e sem PC.
#ifndef LUZ_IP
#define LUZ_IP ""
#endif
#ifndef VENT_IP
#define VENT_IP ""
#endif

// Ar-condicionado e bomba da piscina pela nuvem da Tuya, com senha. Sem ZE_SENHA, ficam desligados.
#ifndef TUYA_ID
#define TUYA_ID     ""
#define TUYA_SECRET ""
#define TUYA_HOST   ""
#define TUYA_HUB    ""
#define TUYA_AR     ""
#define TUYA_BOMBA  ""
#endif
#ifndef TUYA_ASP          // aspirador
#define TUYA_ASP ""
#endif
#ifndef TASK_CHAVE              // tarefas no Task Master e no DevKanban (Neon); a chave so cria
#define TASK_CHAVE ""
#define TASK_NEON  ""
#endif
#ifndef DEV_CHAVE
#define DEV_CHAVE ""
#define DEV_NEON  ""
#endif
#ifndef AGENDA_CHAVE
#define AGENDA_CHAVE ""
#define AGENDA_NEON  ""
#endif
#ifndef ZE_SENHA
#define ZE_SENHA ""
#endif

// Uso fora de casa: um mensageiro MQTT leva os pedidos. Sem REMOTO_HOST, fica desligado.
#ifndef REMOTO_HOST
#define REMOTO_HOST   ""
#define REMOTO_USER   ""
#define REMOTO_PASS   ""
#endif
#ifndef REMOTO_CHAVE
#define REMOTO_CHAVE  ""      // 64 letras/numeros ao acaso: assina cada pedido
#define REMOTO_CASA   ""
#define REMOTO_PAGINA ""
#endif
#ifndef REMOTO_URI
#define REMOTO_URI "mqtts://" REMOTO_HOST ":8883"
#endif

#define PIN_SERVO   14      // servo continuo (braco). Nao use 34-39: sao so entrada
#define SERVO_NEUTRO 90     // pulso em que ele fica parado; ajuste se ficar girando devagar
#define SERVO_VEL    35     // quanto afasta do neutro nos movimentos

// OLED azul/amarelo: linhas 0-15 amarelas, 16-63 azuis. O rosto fica so no azul.
#define FACE_TOP    17
#define FACE_CY     40
#define FACE_MAXH   44

#define FRAME_MS    40
#define SLEEP_MS 60000      // sem interacao por 60s -> dorme
#define REACT_MS  2200
#define ANIM_MS   1300      // quanto ele "atua" antes de mostrar o texto
#define TEXT_MS  10000      // quanto o texto fica na tela
#define CRYPTO_TTL  60000   // cotacao vale 1 min
#define WX_TTL     600000   // clima vale 10 min

enum Mood { NEUTRO, FELIZ, TRISTE, BRAVO, SONO, CURIOSO, SURPRESO, PENSANDO, NMOODS };
const char *MOOD_NAME[] = { "neutro","feliz","triste","bravo","sono","curioso","surpreso","pensando" };

enum { W, H, R, DY, TT, TO, HR, DYR, NP };
const float LOOKS[NMOODS][NP] = {
  { 36, 40, 10,  0,  0,  0, 1.00,  0 },   // NEUTRO
  { 36, 24, 12, -5,  0,  0, 1.00,  0 },   // FELIZ
  { 34, 30, 10,  7,  0, 14, 1.00,  0 },   // TRISTE
  { 38, 34,  8,  0, 16,  0, 1.00,  0 },   // BRAVO
  { 36,  4,  2,  9,  0,  0, 1.00,  0 },   // SONO
  { 36, 40, 10, -2,  0,  0, 0.65,  7 },   // CURIOSO
  { 44, 48, 14, -2,  0,  0, 1.00,  0 },   // SURPRESO
  { 30, 26,  9, -7,  0,  0, 0.85, -2 },   // PENSANDO - olhando pra cima
};

const int SFX[NMOODS][4][2] = {
  { {700,70},{0,0},{0,0},{0,0} },
  { {700,80},{900,80},{1200,120},{0,0} },
  { {600,140},{450,200},{0,0},{0,0} },
  { {300,90},{240,90},{300,90},{240,160} },
  { {500,180},{380,260},{0,0},{0,0} },
  { {900,70},{1150,90},{0,0},{0,0} },
  { {1400,60},{1800,60},{1400,60},{0,0} },
  { {820,60},{0,120},{820,60},{0,0} },              // PENSANDO - dois toques
};

Adafruit_SSD1306 oled(128, 64, &Wire, -1);
Servo arm;
typedef std::function<String(const char *)> Pega;   // de onde vem os campos de um pedido
struct Step { int8_t d; uint16_t ms; };   // no topo: a IDE poe os prototipos antes das funcoes

// ---- alarmes: ficam na memoria da placa e tocam mesmo com a pagina fechada ----
#define AL_MAX     10
#define AL_TOCA_MS 120000     // toca por ate 2 minutos
#define AL_ATRASO  600        // ligou ate 10 min depois da hora: ainda toca
#define AL_BIPE    "1568,140,0,80,1568,140,0,80,2093,220,0,700"
#define HORA_OK    1700000000 // relogio abaixo disso = ainda nao acertou pela internet
struct Alarme { uint16_t id; time_t quando; uint8_t dias; String txt; };   // dias: bit 0 domingo ... 6 sabado; 0 = uma vez
Alarme al[AL_MAX];
int alN = 0;
bool alOn = false;            // tocando agora
String alTxt, alSom, alHora;
uint32_t tAlarme = 0;
Preferences nvs;
uint32_t bombaOff = 0;                          // 0 = nada programado. Depois do setup, so a tarefa de rede mexe

// ---- pedra, papel e tesoura ----
enum RpsPhase { RPS_OFF, RPS_COUNT, RPS_REVEAL, RPS_RESULT };
RpsPhase rps = RPS_OFF;
int rpsPick = 0, rpsUser = 0, rpsOutcome = 0;   // outcome: 1 cozmo ganhou, -1 voce, 0 empate
int rpsStep = -1, scoreCozmo = 0, scoreVoce = 0;
uint32_t tRps = 0;
const char *RPS_NAME[] = { "pedra", "papel", "tesoura" };
const char *RPS_UP[]   = { "PEDRA", "PAPEL", "TESOURA" };
#define RPS_STEP_MS   800     // duracao de cada numero da contagem
#define RPS_WAIT_MS 30000     // quanto espera voce dizer sua jogada
#define RPS_SHOW_MS  6000     // quanto o resultado fica na tela

// ---- copo d'agua (HC-SR04 apontado para baixo) ----
#define US_TRIG   18
#define US_ECHO   19          // pelo divisor de tensao! o ECHO sai 5V
#define CUP_MOUNT_CM   3.0    // distancia do sensor ate a BORDA do copo (meça e ajuste)
#define CUP_FULL_PCT    85    // quando considera cheio (deixa espaco pra nao derramar)
#define CUP_OVER_PCT    98    // quando avisa que vai transbordar
#define CUP_CONFIRM      4    // leituras seguidas acima do limite (ignora o fio de agua)
#define CUP_TIMEOUT 180000    // desiste depois de 3 min
enum CupPhase { CUP_OFF, CUP_FILL, CUP_FULL, CUP_OVER };
CupPhase cup = CUP_OFF;
float cupEmpty = 0, cupDepth = 0, cupRing[5];
int cupN = 0, cupPct = 0, cupHits = 0;
uint32_t tCup = 0, tCupPing = 0, tCupBeep = 0;
WebServer web(80);

Mood mood = NEUTRO;
float cur[NP], tgt[NP];
bool autoMode = true;
volatile uint32_t micLast = 0;
uint32_t tFrame = 0, tBlink = 0, tTouch = 0, tReact = 0, tSfx = 0, tAnsw = 0;
uint32_t talkUntil = 0;     // enquanto millis() < talkUntil, ele esta falando
int8_t   lightMask = -1;    // -1 = luzes seguem o humor; senao bits: 1 verde, 2 amarelo, 4 vermelho
bool     lightBlink = false;
uint32_t holdUntil = 0;     // expressao pedida por voz: ouvir/pensar nao sobrescreve
uint16_t blinkDur = 0;
int sfxIdx = -1;
String myIP;

// ---- conversa (trocado entre o loop e a tarefa de rede) ----
volatile bool askPending = false, thinking = false, answerReady = false;
String pendingQ, answer, lastQ;
String askAlarmes;             // copia da lista de alarmes para a tarefa de rede
String askCmd;                 // acao pedida pela caixa de texto, em JSON (a pagina executa)
String askSong, askNotes;      // musica pedida pela caixa de texto (a pagina e quem toca)
int askBpm = 0;

// ---- dados reais ----
float btcBrl = 0, ethBrl = 0, tempC = -999;
uint32_t tCrypto = 0, tWx = 0;

void IRAM_ATTR onMicEdge() {
  uint32_t t = millis();
  if (t - micLast > MIC_DEBOUNCE) micLast = t;
}

// ---- a pagina, o cadastro do app e o icone: o codigo em TypeScript fica em web/ ----
#include "pagina.h"


// cada passo: direcao (-1, 0, +1) e duracao em ms. Servo continuo nao tem posicao,
// entao "tchau" e ir e voltar pelo mesmo tempo.
const Step WAVE[]  = { {1,180},{-1,180},{1,180},{-1,180},{1,180},{-1,180},{0,0} };
const Step SPIN[]  = { {1,700},{0,0} };
const Step SHAKE[] = { {1,130},{-1,130},{0,540},{1,130},{-1,130},{0,540},{1,130},{-1,130},{0,0} };
const Step DANCE[] = { {1,250},{-1,250},{0,150},{1,400},{-1,400},{1,150},{-1,150},{0,0} };
const Step *armSeq = nullptr;
int armIdx = 0;
uint32_t tArm = 0;
bool armOn = false;

void armWrite(int d) {
  if (d == 0) { if (armOn) { arm.write(SERVO_NEUTRO); arm.detach(); armOn = false; } return; }
  if (!armOn) { arm.attach(PIN_SERVO, 500, 2400); armOn = true; }
  arm.write(constrain(SERVO_NEUTRO + d * SERVO_VEL, 0, 180));
}

void armStart(const Step *seq) { armSeq = seq; armIdx = 0; tArm = 0; }

void armTick() {
  if (!armSeq || millis() < tArm) return;
  const Step &st = armSeq[armIdx];
  if (st.ms == 0) { armWrite(0); armSeq = nullptr; return; }   // fim: para e solta o servo
  armWrite(st.d);
  tArm = millis() + st.ms;
  armIdx++;
}

void setMood(Mood m) {
  if (m != mood) { sfxIdx = 0; tSfx = 0; }
  mood = m;
  for (int i = 0; i < NP; i++) tgt[i] = LOOKS[m][i];
}

void leds() {
  bool g = 0, y = 0, r = 0;
  if (cup != CUP_OFF) {                        // barra: vermelho > +amarelo > +verde
    if (cup == CUP_FILL) { r = cupPct >= 5; y = cupPct >= 40; g = cupPct >= 70; }
    else { bool on = (millis() / (cup == CUP_OVER ? 100 : 250)) % 2; r = y = g = on; }
    if (PIN_G >= 0) digitalWrite(PIN_G, g);
    digitalWrite(PIN_Y, y); digitalWrite(PIN_R, r);
    return;
  }
  if (rps == RPS_COUNT) {                      // 3 vermelho, 2 amarelo, 1 verde
    r = rpsStep <= 0; y = rpsStep == 1; g = rpsStep == 2;
    if (PIN_G >= 0) digitalWrite(PIN_G, g);
    digitalWrite(PIN_Y, y); digitalWrite(PIN_R, r);
    return;
  }
  if (lightMask >= 0) {                        // luz pedida por voz tem prioridade
    bool on = !lightBlink || (millis() / 400) % 2;
    g = on && (lightMask & 1); y = on && (lightMask & 2); r = on && (lightMask & 4);
    if (PIN_G >= 0) digitalWrite(PIN_G, g);
    digitalWrite(PIN_Y, y); digitalWrite(PIN_R, r);
    return;
  }
  switch (mood) {
    case FELIZ:    g = 1; break;
    case CURIOSO:  y = 1; break;
    case SURPRESO: y = 1; r = 1; break;
    case BRAVO:    r = 1; break;
    case TRISTE:   y = (millis() / 700) % 2; break;
    case PENSANDO: g = (millis() / 250) % 2; break;
    default: break;
  }
  if (PIN_G >= 0) digitalWrite(PIN_G, g);
  digitalWrite(PIN_Y, y); digitalWrite(PIN_R, r);
}

// ---- musica no buzzer: lista de notas (Hz, ms) tocada aos poucos pelo loop ----
#define TUNE_MAX    160
#define TUNE_MAX_MS 45000
uint16_t tuneF[TUNE_MAX], tuneD[TUNE_MAX];
int tuneN = 0, tuneI = 0;
uint32_t tTune = 0;

// Le "659,200,0,100,..." (frequencia,duracao; 0 = pausa). Devolve a duracao total, 0 se invalida.
uint32_t tuneStart(const String &txt) {
  tuneN = 0;
  int n = 0; uint32_t total = 0;
  const char *p = txt.c_str();
  while (*p && n < TUNE_MAX && total < TUNE_MAX_MS) {
    char *fim;
    long f = strtol(p, &fim, 10);
    if (fim == p || *fim != ',') return 0;
    p = fim + 1;
    long d = strtol(p, &fim, 10);
    if (fim == p || (*fim && *fim != ',')) return 0;
    p = *fim ? fim + 1 : fim;
    tuneF[n] = f <= 0 ? 0 : constrain(f, 100, 5000);
    tuneD[n] = constrain(d, 30, 3000);
    total += tuneD[n++];
  }
  if (!n) return 0;
  tuneI = 0; tTune = millis(); tuneN = n;
  return total;
}

void tuneTick() {
  if (!tuneN || (int32_t)(millis() - tTune) < 0) return;
  if (tuneI >= tuneN) { tuneN = 0; return; }
  int f = tuneF[tuneI], d = tuneD[tuneI];
  if (f) tone(SPK, f, d * 9 / 10);      // 10% de silencio separa as notas
  tTune += d;                           // soma no relogio da musica: nao acumula atraso
  tTouch = millis();                    // nao dorme no meio da musica
  tuneI++;
}

void playSfx() {
  if (tuneN) { sfxIdx = -1; return; }   // a musica tem prioridade sobre os bipes de humor
  if (sfxIdx < 0 || sfxIdx > 3) return;
  uint32_t now = millis();
  if (now < tSfx) return;
  int f = SFX[mood][sfxIdx][0], d = SFX[mood][sfxIdx][1];
  if (f == 0 && d == 0) { sfxIdx = -1; return; }
  if (f) tone(SPK, f, d);
  tSfx = now + d + 25;
  sfxIdx++;
}

// ---------------- dados reais ----------------

String httpGet(const char *url) {
  WiFiClientSecure cli;
  cli.setInsecure();                 // sem validar certificado: projeto de bancada
  HTTPClient http;
  http.setTimeout(8000);
  if (!http.begin(cli, url)) { Serial.printf("begin falhou: %s\n", url); return ""; }
  String out;
  int code = http.GET();
  if (code == 200) out = http.getString();
  else Serial.printf("GET %d (%s) em %s\n", code,
                     http.errorToString(code).c_str(), url);
  http.end();
  return out;
}

void fetchCrypto() {
  if (tCrypto && millis() - tCrypto < CRYPTO_TTL) return;
  String s = httpGet("https://api.coingecko.com/api/v3/simple/price"
                     "?ids=bitcoin,ethereum&vs_currencies=brl");
  JsonDocument d;
  if (deserializeJson(d, s)) return;
  btcBrl = d["bitcoin"]["brl"] | 0.0f;
  ethBrl = d["ethereum"]["brl"] | 0.0f;
  if (btcBrl > 0) tCrypto = millis();
}

void fetchWeather() {
  if (tWx && millis() - tWx < WX_TTL) return;
  String s = httpGet("https://api.open-meteo.com/v1/forecast?latitude=" LAT
                     "&longitude=" LON "&current=temperature_2m");
  JsonDocument d;
  if (deserializeJson(d, s)) return;
  if (!d["current"]["temperature_2m"].isNull()) {
    tempC = d["current"]["temperature_2m"];
    tWx = millis();
  }
}

String horaAgora() {
  struct tm t;
  if (!getLocalTime(&t, 200)) return "desconhecida";
  char buf[24];
  strftime(buf, sizeof(buf), "%H:%M de %d/%m", &t);
  static const char *DS[] = { "domingo","segunda","terca","quarta","quinta","sexta","sabado" };
  char iso[16];
  strftime(iso, sizeof(iso), "%Y-%m-%d", &t);
  return String(buf) + "; hoje=" + DS[t.tm_wday] + " " + iso;
}

// ---------------- alarmes ----------------
// primeira vez que o relogio marca h:m depois de "de", em um dos dias pedidos (0 = qualquer dia)
time_t proxima(int h, int m, uint8_t dias, time_t de) {
  for (int i = 0; i <= 7; i++) {
    struct tm x;
    localtime_r(&de, &x);
    x.tm_mday += i; x.tm_hour = h; x.tm_min = m; x.tm_sec = 0; x.tm_isdst = -1;
    time_t q = mktime(&x);                 // acerta sozinho virada de mes e de ano
    if (q > de && (!dias || (dias >> x.tm_wday & 1))) return q;
  }
  return 0;
}

String quandoTxt(time_t q) {               // "hoje as 07:00", "amanha as 07:00", "sex 25/12 as 07:00"
  static const char *D[] = { "dom","seg","ter","qua","qui","sex","sab" };
  time_t t = time(nullptr), am = proxima(0, 0, 0, t), dep = proxima(0, 0, 0, am);
  struct tm x;
  localtime_r(&q, &x);
  char h[12], d[16];
  strftime(h, sizeof(h), " as %H:%M", &x);
  snprintf(d, sizeof(d), "%s %02d/%02d", D[x.tm_wday], x.tm_mday, x.tm_mon + 1);
  return String(q < am ? "hoje" : q < dep ? "amanha" : d) + h;
}

String alChave(uint16_t id) { return "n" + String(id); }   // onde fica a musica desse alarme

bool alSalvar() {
  JsonDocument d;
  JsonArray l = d.to<JsonArray>();
  for (int i = 0; i < alN; i++) {
    JsonObject o = l.add<JsonObject>();
    o["i"] = al[i].id; o["q"] = (uint32_t)al[i].quando; o["d"] = al[i].dias; o["x"] = al[i].txt;
  }
  String s;
  serializeJson(d, s);
  return nvs.putString("lista", s) == s.length();
}

void alCarregar() {
  nvs.begin("alarmes");
  bombaOff = nvs.getUInt("bombaOff", 0);
  JsonDocument d;
  if (!nvs.isKey("lista") || deserializeJson(d, nvs.getString("lista"))) return;
  for (JsonObject o : d.as<JsonArray>())
    if (alN < AL_MAX) al[alN++] = { o["i"], (time_t)(o["q"] | 0u), o["d"], o["x"].as<String>() };
}

void alTirar(int i) {
  if (nvs.isKey(alChave(al[i].id).c_str())) nvs.remove(alChave(al[i].id).c_str());
  for (alN--; i < alN; i++) al[i] = al[i + 1];
}

void alParar() {
  alOn = false; tuneN = 0; noTone(SPK);
  setMood(FELIZ); tReact = tTouch = millis();
}

void alarmeTick() {
  uint32_t now = millis();
  if (alOn) {
    tTouch = now;
    if (now - tAlarme > AL_TOCA_MS) alParar();
    else if (!tuneN && !tuneStart(alSom)) { alSom = AL_BIPE; tuneStart(alSom); }
  }
  static uint32_t tVe = 0;
  if (now - tVe < 500) return;
  tVe = now;
  time_t t = time(nullptr);
  if (t < HORA_OK) {
    // faltou luz e a placa ligou antes do roteador: sem hora nao ha alarme, entao tenta de novo
    if (alN && now > 180000 && WiFi.getMode() == WIFI_AP && !WiFi.softAPgetStationNum()) ESP.restart();
    return;
  }
  if (alOn || thinking) return;
  for (int i = 0; i < alN; i++) {
    if (al[i].quando > t) continue;
    struct tm x;
    localtime_r(&al[i].quando, &x);
    char h[6];
    strftime(h, sizeof(h), "%H:%M", &x);
    bool perdido = t - al[i].quando > AL_ATRASO;
    alHora = h; alTxt = al[i].txt;
    String k = alChave(al[i].id);
    alSom = nvs.isKey(k.c_str()) ? nvs.getString(k.c_str()) : String(AL_BIPE);
    if (al[i].dias) al[i].quando = proxima(x.tm_hour, x.tm_min, al[i].dias, t);
    else alTirar(i);
    alSalvar();
    if (perdido) {
      answer = "Perdi o alarme das " + alHora + ", eu estava desligado.";
      setMood(TRISTE); tAnsw = tTouch = now;
    } else {
      alOn = true; tAlarme = now; tuneN = 0; tAnsw = tReact = 0;
      setMood(SURPRESO);
    }
    return;
  }
}

const char *alCriar(JsonDocument &d, time_t q, uint8_t dias, String txt, const String &som) {
  int i = 0;
  while (i < alN && !(al[i].quando == q && al[i].dias == dias)) i++;   // pedido repetido nao vira dois
  if (i == AL_MAX) return "ja tenho 10 alarmes, cancele um";
  if (i == alN) {
    uint16_t id = nvs.getUShort("id", 0) + 1;
    if (!id) id = 1;
    nvs.putUShort("id", id);
    al[alN++] = { id, q, dias, "" };
  }
  al[i].txt = "";
  for (char c : txt) if (c >= 32 && c < 127 && al[i].txt.length() < 40) al[i].txt += c;
  bool ok = !som.length() || nvs.putString(alChave(al[i].id).c_str(), som) == som.length();
  if (!ok || !alSalvar()) { alTirar(i); alSalvar(); return "nao consegui gravar o alarme na memoria"; }
  d["id"] = al[i].id; d["quando"] = quandoTxt(q); d["dias"] = dias;
  return nullptr;
}

// "07:30" ou "2026-12-31" -> numeros. O sscanf faria isso, mas ocupa muito espaco na placa
bool lerNumeros(const String &t, char sep, int *a, int *b, int *c = nullptr) {
  int *v[] = { a, b, c }, i = 0, dig = 0;
  *a = *b = 0; if (c) *c = 0;
  for (char x : t) {
    if (x == sep) { if (!dig || ++i > 2 || !v[i]) return false; dig = 0; }
    else if (x >= '0' && x <= '9' && ++dig < 5) *v[i] = *v[i] * 10 + x - '0';
    else return false;
  }
  return dig && i == (c ? 2 : 1);
}

// a=add (s=segundos | t=HH:MM [d=AAAA-MM-DD] [r=dias]) [x=texto] [n=notas] | del (id | t | todos) | stop | snooze | list
void alarmeFaz(const Pega &arg, JsonDocument &d) {   // so no loop: ele tambem le a lista
  String a = arg("a"), n = arg("n");
  const char *err = nullptr;
  time_t t = time(nullptr);
  int h = -1, m = -1;
  bool temHora = lerNumeros(arg("t"), ':', &h, &m) && h < 24 && m < 60;
  if (a == "add") {
    time_t q = 0;
    uint8_t dias = arg("r").toInt() & 127;
    if (n.length() > 1500) n = "";
    if (t < HORA_OK) err = "ainda nao acertei o relogio pela internet";
    else if (arg("s").length()) {
      long s = arg("s").toInt();
      dias = 0;
      if (s < 5 || s > 366L * 86400) err = "use de 5 segundos ate 1 ano"; else q = t + s;
    }
    else if (!temHora) err = "faltou a hora do alarme, por exemplo 07:00";
    else if (arg("d").length() && !dias) {
      struct tm x = {};
      int Y = 0, M = 0, D = 0;
      lerNumeros(arg("d"), '-', &Y, &M, &D);
      x.tm_year = Y - 1900; x.tm_mon = M - 1; x.tm_mday = D; x.tm_hour = h; x.tm_min = m; x.tm_isdst = -1;
      q = mktime(&x);
      if (Y < 2024 || x.tm_mday != D || x.tm_mon != M - 1) err = "data invalida";
      else if (q <= t) err = "essa hora ja passou";
      else if (q > t + 366L * 86400) err = "so marco alarme para ate 1 ano";
    }
    else q = proxima(h, m, dias, t);
    if (!err) err = alCriar(d, q, dias, arg("x"), n);
  } else if (a == "del") {
    int c = 0;
    for (int i = alN - 1; i >= 0; i--) {
      struct tm x;
      localtime_r(&al[i].quando, &x);
      if (arg("todos").length() || (arg("id").length() ? al[i].id == arg("id").toInt()
                                                 : temHora && x.tm_hour == h && x.tm_min == m)) { alTirar(i); c++; }
    }
    if (c) alSalvar();
    d["n"] = c;
    if (!c) err = "nao achei esse alarme";
  } else if (a == "stop") {
    d["parou"] = alOn;
    if (alOn) alParar();
  } else if (a == "snooze") {
    if (!alOn) err = "nenhum alarme esta tocando";
    else {
      err = alCriar(d, t + 600, 0, alTxt, alSom == AL_BIPE ? String("") : alSom);
      if (!err) alParar();
    }
  }
  if (err) d["erro"] = err;
  JsonArray l = d["lista"].to<JsonArray>();
  for (int i = 0; i < alN; i++) {
    JsonObject o = l.add<JsonObject>();
    o["id"] = al[i].id; o["quando"] = quandoTxt(al[i].quando); o["dias"] = al[i].dias; o["txt"] = al[i].txt;
  }
  d["tocando"] = alOn;
}
void alarmeWeb() {
  JsonDocument d;
  alarmeFaz([](const char *n) { return web.arg(n); }, d);
  String o;
  serializeJson(d, o);
  web.send(200, "application/json", o);
}
// pedido que chegou de fora: a tarefa de rede deixa aqui e espera o loop executar
JsonDocument *alPed = nullptr, *alRes = nullptr;
volatile bool alEspera = false;
void alarmeDeFora() {
  if (!alEspera) return;
  if ((*alPed)["d"] == "cara") {             // expressao pedida de fora: fica 1 minuto
    int m = atoi((*alPed)["c"] | "0");
    setMood((Mood)constrain(m, 0, NMOODS - 1));
    tTouch = millis(); tReact = 0; tAnsw = 0; holdUntil = millis() + 60000;
    (*alRes)["ok"] = true;
    alEspera = false;
    return;
  }
  if ((*alPed)["d"] == "musica") {           // p.n = "freq,ms,..."; c = tocar | stop
    if (alOn) (*alRes)["erro"] = "tem um alarme tocando agora";
    else {
      bool para = (*alPed)["c"] == "stop";
      uint32_t ms = tuneStart(para ? String("") : (*alPed)["p"]["n"].as<String>());
      if (ms) { setMood(FELIZ); holdUntil = millis() + ms; }
      else noTone(SPK);
      if (ms || para) (*alRes)["ok"] = true; else (*alRes)["erro"] = "a melodia veio errada";
    }
    tTouch = millis();
    alEspera = false;
    return;
  }
  JsonObjectConst p = (*alPed)["p"];
  alarmeFaz([p](const char *n) { return !strcmp(n, "a") ? (*alPed)["c"].as<String>() : p[n].isNull() ? String("") : p[n].as<String>(); }, *alRes);
  tTouch = millis();
  alEspera = false;
}

// ---------------- o modelo ----------------

// Envia o pedido para um modelo do Gemini. Devolve o codigo HTTP (negativo = sem conexao).
int postGemini(const char *modelo, const String &body, String &resp, int limiteMs) {
  WiFiClientSecure cli;
  cli.setInsecure();
  HTTPClient http;
  http.setTimeout(limiteMs);
  String url = String("https://generativelanguage.googleapis.com/v1beta/models/") + modelo + ":generateContent";
  if (!http.begin(cli, url)) return -1;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-goog-api-key", GEMINI_KEY);   // no cabecalho, para a chave nao ir na URL
  int code = http.POST(body);
  resp = http.getString();
  http.end();
  Serial.printf("POST %s: %d heap %u\n", modelo, code, ESP.getFreeHeap());
  return code;
}

// ---------------- ar e bomba (nuvem da Tuya) ----------------
// A pagina deixa o pedido em /nuvem e a tarefa de rede executa, para o rosto nao congelar.
enum TuFase { TU_LIVRE, TU_FILA, TU_FAZENDO };
volatile TuFase tuFase = TU_LIVRE;
String tuDisp, tuAcao, tuVal, tuResp, tuToken, tuTit, tuQuando;
uint32_t tuId = 0, tTuFila = 0, tTuToken = 0, tuTokenMs = 0;

void sha256(const uint8_t *a, size_t na, const uint8_t *b, size_t nb, uint8_t *out) {
  SHA256Builder s;
  s.begin(); s.add(a, na); if (nb) s.add(b, nb); s.calculate(); s.getBytes(out);
}
String hexa(const uint8_t *b, bool maiusc) {
  String o; char t[3];
  for (int i = 0; i < 32; i++) { snprintf(t, 3, maiusc ? "%02X" : "%02x", b[i]); o += t; }
  return o;
}
String hmac(const char *chave, const String &m, bool maiusc) {   // HMAC-SHA256; chave de ate 64 letras
  uint8_t i[64], o[64], h[32];
  size_t n = strlen(chave);
  for (size_t k = 0; k < 64; k++) { uint8_t c = k < n ? chave[k] : 0; i[k] = c ^ 0x36; o[k] = c ^ 0x5c; }
  sha256(i, 64, (const uint8_t *)m.c_str(), m.length(), h);
  sha256(o, 64, h, 32, h);
  return hexa(h, maiusc);
}
static_assert(sizeof(TUYA_SECRET) <= 65 && sizeof(REMOTO_CHAVE) <= 65, "chave longa demais");

// Uma chamada; r recebe a resposta inteira. Devolve "" se deu certo, ou o erro.
String tuChama(WiFiClientSecure &cli, const String &url, const String &corpo, JsonDocument &r, bool comToken = true) {
  char t[24]; uint8_t h[32];
  snprintf(t, sizeof t, "%lld%03lu", (long long)time(nullptr), millis() % 1000);
  sha256((const uint8_t *)corpo.c_str(), corpo.length(), nullptr, 0, h);
  String tk = comToken ? tuToken : String("");
  HTTPClient http;
  http.setReuse(true);
  http.setTimeout(8000);
  if (!http.begin(cli, String("https://" TUYA_HOST) + url)) return "nao conectei na Tuya";
  http.addHeader("client_id", TUYA_ID);
  http.addHeader("t", t);
  http.addHeader("sign_method", "HMAC-SHA256");
  http.addHeader("sign", hmac(TUYA_SECRET, String(TUYA_ID) + tk + t + (corpo.length() ? "POST" : "GET") + "\n" + hexa(h, false) + "\n\n" + url, true));
  if (comToken) http.addHeader("access_token", tk);
  if (corpo.length()) http.addHeader("Content-Type", "application/json");
  int code = corpo.length() ? http.POST(corpo) : http.GET();
  String s = http.getString();
  http.end();
  r.clear();
  if (code != 200 || deserializeJson(r, s)) return "a Tuya nao respondeu (" + String(code) + ")";
  if (r["success"] | false) return "";
  if ((r["code"] | 0) == 1010) tuToken = "";    // token venceu
  return "a Tuya recusou: " + String(r["msg"] | "sem motivo");
}
String tuPede(WiFiClientSecure &cli, const String &url, const String &corpo, JsonDocument &r) {
  String e;
  for (int i = 0; i < 2; i++) {
    if (!tuToken.length() || millis() - tTuToken > tuTokenMs) {
      e = tuChama(cli, "/v1.0/token?grant_type=1", "", r, false);
      if (e.length()) return e;
      tuToken = r["result"]["access_token"] | "";
      tuTokenMs = max(60, (r["result"]["expire_time"] | 3600) - 120) * 1000UL;
      tTuToken = millis();
    }
    e = tuChama(cli, url, corpo, r);
    if (!e.length() || tuToken.length()) return e;   // so repete se o motivo foi token vencido
  }
  return e;
}
int tuBombaLigada(WiFiClientSecure &cli, JsonDocument &r) {   // 1, 0 ou -1 se nao deu para saber
  if (tuPede(cli, "/v1.0/iot-03/devices/" TUYA_BOMBA "/status", "", r).length()) return -1;
  for (JsonObject x : r["result"].as<JsonArray>()) if (x["code"] == "switch_1") return (x["value"] | false) ? 1 : 0;
  return -1;
}
// Desligamento programado da bomba: a hora fica gravada na placa, entao vale com a pagina fechada e depois de faltar luz.
#define BOMBA_MAX_MIN 720
bool bombaMarca(uint32_t q) {
  if (q == bombaOff) return true;
  if (q ? nvs.putUInt("bombaOff", q) != 4 : !nvs.remove("bombaOff")) return false;
  bombaOff = q;
  return true;
}
// Aspirador: ligar, parar, base, achar ou estado. So diz que fez depois de ver o estado mudar.
String aspFaz(WiFiClientSecure &cli, const String &id, const String &acao, JsonDocument &sai) {
  const String u = "/v1.0/iot-03/devices/" + id;
  JsonDocument r;
  String e = tuPede(cli, u, "", r), st, modo;
  if (e.length()) return e;
  if (!(r["result"]["online"] | false)) return "ele esta sem internet ou sem bateria";
  auto manda = [&](const String &c) { return tuPede(cli, u + "/commands", "{\"commands\":[" + c + "]}", r); };
  auto le = [&]() {
    String x = tuPede(cli, u + "/status", "", r);
    if (x.length()) return x;
    for (JsonObject o : r["result"].as<JsonArray>()) {
      const String c = o["code"] | "";
      if (c == "status") st = o["value"] | "";
      else if (c == "electricity_left") sai["bateria"] = o["value"];
      else if (c == "fault" && (o["value"] | 0)) sai["falha"] = o["value"];
    }
    return String("");
  };
  if (acao == "achar") {                          // o apito fica "ligado": sem desligar antes, ele ignora o pedido
    e = manda("{\"code\":\"seek\",\"value\":false}");
    delay(2000);
    return e.length() ? e : manda("{\"code\":\"seek\",\"value\":true}");
  }
  auto limpando = [&]() { return st.indexOf("clean") >= 0 || st == "smart" || st == "random" || st == "wall_follow" || st == "spiral"; };
  auto noLugar = [&]() { return st == "goto_charge" || st == "charging" || st == "charge_done"; };
  auto feito = [&]() { return acao == "ligar" ? limpando() : acao == "base" ? noLugar() : !limpando(); };
  e = le();
  if (e.length()) return e;
  if (acao != "estado" && !feito()) {
    if (acao == "ligar" && sai["falha"].is<int>()) return "ele avisa um problema (codigo " + sai["falha"].as<String>() + "). Olhe o aparelho";
    e = manda(acao == "base" ? "{\"code\":\"mode\",\"value\":\"chargego\"}" : String("{\"code\":\"power_go\",\"value\":") + (acao == "ligar" ? "true}" : "false}"));
    if (e.length()) return e;
    int visto = 0;                                // ao ligar, ele pode sair e parar com erro uns 4 s depois: acompanha
    for (int i = 0; i < 8; i++) {
      delay(1200);
      e = le();
      if (e.length()) return e;
      if (feito()) { if (++visto >= (acao == "ligar" ? 5 : 1)) break; }
      else if (visto) return "ele tentou sair e parou sozinho. Veja se esta reto no chao e limpe os sensores embaixo dele";
    }
    if (!feito()) return "mandei o comando, mas ele nao confirmou. Olhe o aparelho";
  }
  sai["asp"] = limpando() ? String("limpando") : st == "goto_charge" ? String("voltando para a base") : st == "charging" ? String("carregando na base")
             : st == "charge_done" ? String("na base, carregado") : st == "sleep" ? String("dormindo") : st == "standby" || st == "paused" ? String("parado") : "em " + st;
  return "";
}
String tuFaz(const String &disp, const String &acao, const String &val, JsonDocument &sai) {
  WiFiClientSecure cli;
  cli.useBuiltinCACertBundle();                 // confere o certificado: aqui passa a chave da casa
  if (disp == "aspirador") return aspFaz(cli, TUYA_ASP, acao, sai);
  JsonDocument r;
  String e;
  if (disp == "ar") {
    const String base = "/v2.0/infrareds/" TUYA_HUB;
    if (acao == "estado") {
      e = tuPede(cli, base + "/remotes/" TUYA_AR "/ac/status", "", r);
      if (!e.length()) { sai["ligado"] = String(r["result"]["power"].as<String>()) == "1"; sai["temp"] = r["result"]["temp"].as<String>().toInt(); }
      return e;
    }
    String c = acao == "temp" ? "{\"code\":\"temp\",\"value\":" + val + "}"
                              : String("{\"code\":\"power\",\"value\":") + (acao == "ligar" ? "1}" : "0}");
    return tuPede(cli, base + "/air-conditioners/" TUYA_AR "/command", c, r);
  }
  if (acao == "cancelar") {
    if (!bombaOff) return "a bomba nao tem desligamento programado";
    if (!bombaMarca(0)) return "nao consegui apagar da memoria. A bomba ainda vai desligar" + quandoTxt(bombaOff);
    sai["cancelou"] = true;
    return "";
  }
  e = tuPede(cli, "/v1.0/iot-03/devices/" TUYA_BOMBA, "", r);
  if (e.length()) return e;
  if (!(r["result"]["online"] | false)) return "o interruptor da bomba esta sem internet";
  int v;
  if (acao == "estado" || acao == "timer") v = tuBombaLigada(cli, r);
  else {
    int quero = acao == "ligar";
    e = tuPede(cli, "/v1.0/iot-03/devices/" TUYA_BOMBA "/commands",
               String("{\"commands\":[{\"code\":\"switch_1\",\"value\":") + (quero ? "true" : "false") + "}]}", r);
    if (e.length()) return e;
    v = -1;
    for (int i = 0; i < 4 && v != quero; i++) { delay(1000); v = tuBombaLigada(cli, r); }   // confere se obedeceu mesmo
    if (v != quero) return "mandei o comando, mas o interruptor nao confirmou. Confira a bomba";
  }
  if (v < 0) return "nao consegui ler o estado da bomba";
  if (acao == "timer") {
    if (!v) return "a bomba ja esta desligada. Ligue primeiro e depois programe";
    if (!bombaMarca(time(nullptr) + val.toInt() * 60)) return "nao consegui gravar na memoria. Nada foi programado";
  }
  if (acao == "desligar") bombaMarca(0);        // ja desligou: o que estava programado perde o sentido
  sai["bomba"] = v ? "ligada" : "desligada";
  if (bombaOff) sai["desliga"] = quandoTxt(bombaOff);
  return "";
}
void bombaTick() {                              // roda na tarefa de rede; se falhar, tenta de novo a cada minuto
  static uint32_t tTenta = 0;
  if (!bombaOff || time(nullptr) < (time_t)max(bombaOff, (uint32_t)HORA_OK) || (tTenta && millis() - tTenta < 60000)) return;
  JsonDocument s;
  String e = tuFaz("bomba", "desligar", "", s);
  tTenta = millis() | 1;
  Serial.printf("bomba programada: %s\n", e.length() ? e.c_str() : "desligou");
  answer = e.length() ? "Nao consegui desligar a bomba na hora marcada. Vou tentar de novo." : "Desliguei a bomba na hora marcada.";
  answerReady = true;
}
// ---------------- tarefas (Neon) ----------------
// Cria no Task Master (task), no DevKanban (dev) ou na Agenda (agenda). quando = "", so o dia (Agenda) ou data em UTC. Devolve "" ou o erro.
String agendaFaz(const String &app, String titulo, const String &quando, JsonDocument &sai) {
  static String token[3];
  static time_t vence[3] = { 0, 0, 0 };
  const int n = app == "dev" ? 1 : app == "agenda" ? 2 : 0;
  const char *chaves[] = { TASK_CHAVE, DEV_CHAVE, AGENDA_CHAVE }, *neons[] = { TASK_NEON, DEV_NEON, AGENDA_NEON };
  const char *chave = chaves[n];
  const String neon = neons[n];     // "ep-nome|c-2.regiao.aws.neon.tech"
  const int b = neon.indexOf('|');
  titulo.trim();
  if (!*chave || b < 0) return "as tarefas nao estao configuradas no Ze";
  if (titulo.length() < 2 || titulo.length() > 400) return "faltou o nome da tarefa";
  for (char c : quando) if (!isdigit(c) && !strchr("-:.TZ", c)) return "a data veio errada";
  const String ep = neon.substring(0, b), regiao = "." + neon.substring(b + 1) + "/neondb/";
  WiFiClientSecure cli;
  cli.useBuiltinCACertBundle();
  for (int i = 0; i < 2; i++) {
    if (!token[n].length() || time(nullptr) > vence[n] - 60) {       // passe anonimo: vale por alguns minutos
      HTTPClient http;
      http.setTimeout(12000);                       // o banco gratuito dorme e leva uns segundos para acordar
      if (!http.begin(cli, "https://" + ep + ".neonauth" + regiao + "auth/token/anonymous")) return "nao conectei no banco";
      int code = http.GET();
      JsonDocument r;
      bool ruim = code != 200 || deserializeJson(r, http.getString());
      http.end();
      if (ruim) return "o banco nao respondeu (" + String(code) + "). A tarefa nao foi criada";
      token[n] = r["token"] | "";
      vence[n] = r["expires_at"] | (time_t)0;
    }
    JsonDocument p, r;
    p["p_chave"] = chave;
    p["p_titulo"] = titulo;
    if (quando.length()) p["p_quando"] = quando;
    String corpo; serializeJson(p, corpo);
    HTTPClient http;
    http.setTimeout(12000);
    if (!http.begin(cli, "https://" + ep + ".apirest" + regiao + "rest/v1/rpc/ze_criar")) return "nao conectei no banco";
    http.addHeader("Content-Type", "application/json");
    http.addHeader("Authorization", "Bearer " + token[n]);
    int code = http.POST(corpo);
    deserializeJson(r, http.getString());
    http.end();
    Serial.printf("tarefa %s: %d heap %u\n", app.c_str(), code, ESP.getFreeHeap());
    if (code == 200 && (r["ok"] | false)) { sai["onde"] = r["onde"]; return ""; }
    if (code == 401 && !i) { token[n] = ""; continue; }                // passe vencido: nada foi criado, pode repetir
    if (code < 0) return "a conexao caiu. Olhe no app se a tarefa foi criada antes de repetir";
    return "o banco recusou: " + String(r["message"] | "sem motivo");
  }
  return "o banco recusou o passe";
}

String tuInvalido(const String &d, const String &a, int g) {   // "" se o pedido existe
  if (d == "task" || d == "dev" || d == "agenda") return a == "criar" ? "" : "nas tarefas eu so sei criar";
  if (!*TUYA_ID) return "o ar e a bomba nao estao configurados no Ze";
  if (d == "aspirador") return !*TUYA_ASP ? "o aspirador nao esta configurado no Ze" : a == "ligar" || a == "parar" || a == "base" || a == "achar" || a == "estado" ? "" : "no aspirador eu so sei ligar, parar, mandar para a base, achar e ver o estado";
  bool simples = a == "ligar" || a == "desligar" || a == "estado";
  if (d == "ar") return simples || (a == "temp" && g >= 16 && g <= 30) ? "" : "no ar eu so sei ligar, desligar e por de 16 a 30 graus";
  if (d == "bomba" && a == "timer") return g >= 1 && g <= BOMBA_MAX_MIN ? "" : "programo a bomba para desligar em 1 minuto ate 12 horas";
  return d == "bomba" && (simples || a == "cancelar") ? "" : "na bomba eu so sei ligar, desligar, programar o desligamento e ver o estado";
}
void tuTarefa() {                               // roda na tarefa de rede
  JsonDocument s;
  String e;
  tuFase = TU_FAZENDO;
  if (millis() - tTuFila > 10000) e = "eu estava ocupado e desisti do pedido. Nada foi feito";   // pedido velho nao mexe em nada
  else if (tuAcao == "criar") e = agendaFaz(tuDisp, tuTit, tuQuando, s);
  else e = tuFaz(tuDisp, tuAcao, tuVal, s);
  s["pronto"] = true;
  if (e.length()) s["erro"] = e; else s["ok"] = true;
  tuResp = ""; serializeJson(s, tuResp);
  tuFase = TU_LIVRE;
}
bool senhaOk(JsonDocument &r) {                 // confere o campo p; 5 erros seguidos travam por 1 minuto
  static int erradas = 0;
  static uint32_t tTrava = 0;
  if (!*ZE_SENHA) { r["erro"] = "falta configurar a senha no Ze"; return false; }
  if (erradas >= 5 && millis() - tTrava < 60000) { r["erro"] = "muitas senhas erradas. Espere um minuto"; return false; }
  if (web.arg("p") == ZE_SENHA) { erradas = 0; return true; }
  if (erradas >= 5) erradas = 0;
  erradas++; tTrava = millis();
  r["erro"] = "senha errada"; r["senha"] = true;
  return false;
}
void nuvemWeb() {                               // POST d,c,v,p = pedir; GET ?id= = buscar o resultado
  if (web.method() != HTTP_POST) {
    bool pronto = tuFase == TU_LIVRE && tuId && strtoul(web.arg("id").c_str(), nullptr, 10) == tuId;
    web.send(200, "application/json", pronto ? tuResp : String("{\"pronto\":false}"));
    return;
  }
  String d = web.arg("d"), a = web.arg("c"), v = web.arg("v"), e;
  JsonDocument r;
  if (senhaOk(r)) {
    int g = v.toInt();
    if (d == "senha") r["ok"] = true;
    else if ((e = tuInvalido(d, a, g)).length()) r["erro"] = e;
    else if (time(nullptr) < HORA_OK) r["erro"] = "ainda estou acertando o relogio pela internet. Tente de novo em instantes";
    else if (tuFase != TU_LIVRE) r["erro"] = "ainda estou fazendo o pedido anterior";
    else {
      tuDisp = d; tuAcao = a; tuVal = String(g); tuTit = web.arg("t"); tuQuando = web.arg("q");
      tuId = esp_random() | 1; tTuFila = millis(); tTouch = millis();
      r["id"] = tuId;
      tuFase = TU_FILA;                         // por ultimo: a outra tarefa le o resto depois disto
    }
  }
  String o; serializeJson(r, o);
  web.send(200, "application/json", o);
}

// ---------------- uso fora de casa (MQTT) ----------------
// Pedido: "<hmac>.<json>", json = {t: hora em ms, id, d, c, v}. So vale assinado, com menos de 30 s e uma vez.
void casaFaz(const String &d, const String &a, JsonDocument &r);
esp_mqtt_client_handle_t mq = nullptr;
QueueHandle_t mqFila = nullptr;

void mqEvento(void *, esp_event_base_t, int32_t id, void *dado) {
  esp_mqtt_event_handle_t e = (esp_mqtt_event_handle_t)dado;
  if (id == MQTT_EVENT_CONNECTED) {
    esp_mqtt_client_subscribe(mq, "ze/" REMOTO_CASA "/pede", 0);
    Serial.println("fora de casa: conectado");
  } else if (id == MQTT_EVENT_DISCONNECTED) Serial.println("fora de casa: caiu, tentando de novo");
  else if (id == MQTT_EVENT_DATA && e->data_len == e->total_data_len && e->data_len > 66 && e->data_len < 900) {
    char *m = (char *)malloc(e->data_len + 1);
    if (!m) return;
    memcpy(m, e->data, e->data_len); m[e->data_len] = 0;
    if (xQueueSend(mqFila, &m, 0) != pdTRUE) free(m);     // cheia: descarta
  }
}
bool remotoVale(const String &m, JsonDocument &p) {
  const int N = 40;
  static String vistos[N];
  static uint32_t vistoEm[N];
  static int n = 0;
  static int64_t ligou = 0;                     // nada de antes de a placa ligar vale: a lista de vistos comeca vazia
  int64_t agora = (int64_t)time(nullptr) * 1000;
  if (agora < (int64_t)HORA_OK * 1000 || m[64] != '.') return false;
  if (!ligou) ligou = agora - millis();
  String j = m.substring(65), h = hmac(REMOTO_CHAVE, "pede|" + j, false);
  uint8_t dif = 0;
  for (int i = 0; i < 64; i++) dif |= h[i] ^ m[i];
  if (dif || deserializeJson(p, j)) return false;
  int64_t t = p["t"] | (int64_t)0;
  String id = p["id"] | "";
  if (id.length() < 8 || id.length() > 32 || t < ligou || llabs(agora - t) > 30000) return false;
  for (int i = 0; i < N; i++) if (vistos[i] == id) return false;
  if (vistos[n].length() && millis() - vistoEm[n] < 65000) return false;   // mais de 40 por minuto: nao da para garantir que nao repete
  vistos[n] = id; vistoEm[n] = millis(); n = (n + 1) % N;
  return true;
}
void remotoTarefa() {                           // roda na tarefa de rede
  char *c;
  if (!mqFila || xQueueReceive(mqFila, &c, 0) != pdTRUE) return;
  String m = c, e;
  free(c);
  JsonDocument p, r;
  if (!remotoVale(m, p)) { Serial.println("fora de casa: pedido recusado"); return; }
  String d = p["d"] | "", a = p["c"] | "", v = p["v"] | "";
  if (d == "luz" || d == "ventilador") casaFaz(d, a, r);
  else if (d == "alarme" || d == "cara" || d == "musica") {
    alPed = &p; alRes = &r; alEspera = true;
    while (alEspera) vTaskDelay(5 / portTICK_PERIOD_MS);
  }
  else {
    e = tuInvalido(d, a, v.toInt());
    if (!e.length()) e = a == "criar" ? agendaFaz(d, p["p"]["t"] | "", p["p"]["q"] | "", r) : tuFaz(d, a, String(v.toInt()), r);
    if (e.length()) r["erro"] = e; else r["ok"] = true;
  }
  r["id"] = p["id"];
  String j; serializeJson(r, j);
  j = hmac(REMOTO_CHAVE, "resp|" + j, false) + "." + j;
  esp_mqtt_client_publish(mq, "ze/" REMOTO_CASA "/responde", j.c_str(), j.length(), 0, 0);
}
void remotoInicia() {
  if (!*REMOTO_HOST || strlen(REMOTO_CHAVE) != 64) return;
  mqFila = xQueueCreate(6, sizeof(char *));
  esp_mqtt_client_config_t c = {};
  c.broker.address.uri = REMOTO_URI;
  c.broker.verification.crt_bundle_attach = esp_crt_bundle_attach;
  c.credentials.username = REMOTO_USER;
  c.credentials.authentication.password = REMOTO_PASS;
  c.session.keepalive = 45;
  c.buffer.out_size = 3072;                     // a lista de alarmes pode ser grande
  mq = esp_mqtt_client_init(&c);
  if (!mq) return;
  esp_mqtt_client_register_event(mq, MQTT_EVENT_ANY, mqEvento, nullptr);
  esp_mqtt_client_start(mq);
}
void remotoWeb() {                              // com a senha, devolve o link que libera um aparelho
  JsonDocument r;
  if (senhaOk(r)) {
    if (!mq) r["erro"] = "o uso fora de casa ainda nao foi configurado";
    else {
      JsonDocument a;
      a["h"] = REMOTO_HOST; a["u"] = REMOTO_USER; a["s"] = REMOTO_PASS; a["k"] = REMOTO_CHAVE; a["c"] = REMOTO_CASA;
      String j; serializeJson(a, j);
      j = base64::encode(j); j.replace("+", "-"); j.replace("/", "_"); j.replace("=", "");
      r["ok"] = true; r["url"] = String(REMOTO_PAGINA "#") + j;
    }
  }
  String o; serializeJson(r, o);
  web.sendHeader("Cache-Control", "no-store");
  web.send(200, "application/json", o);
}

void askLLM(const String &q) {
  fetchCrypto();
  fetchWeather();

  String dados = "cidade=" CIDADE "; hora=" + horaAgora() + "; alarmes marcados=" + askAlarmes;
  if (tempC > -900) dados += "; temperatura=" + String(tempC, 1) + "C";
  if (btcBrl > 0)   dados += "; bitcoin=R$" + String(btcBrl, 0)
                           + "; ethereum=R$" + String(ethBrl, 0);

  // Formato da API do Gemini: instrucao do sistema separada da pergunta
  JsonDocument req;
  req["systemInstruction"]["parts"][0]["text"] =
    "Seu nome e Ze. Voce e o Ze, um robozinho de bancada curioso e simpatico. Fale em portugues do Brasil, "
    "em no maximo 90 caracteres, sem emoji e sem acentos. Use os DADOS quando a pergunta for "
    "sobre hora, clima ou criptomoeda, e nunca invente esses numeros: se o dado nao estiver "
    "nos DADOS, diga que nao conseguiu consultar. Responda somente com JSON no formato "
    "{\"m\":\"<humor>\",\"t\":\"<resposta>\"} onde humor e um de: "
    "neutro, feliz, triste, bravo, curioso, surpreso. "
    "Voce toca musica com bipes no seu buzzer. SO quando pedirem musica, acrescente ao JSON o campo "
    "\"s\" com uma destas: parabens, jingle_bells, noite_feliz, ode_alegria, brilha_brilha, fur_elise. "
    "Se a pedida nao estiver na lista, use \"s\":\"propria\", componha em \"n\" uma melodia curta e original "
    "no estilo (12 a 40 notas no formato \"C5:1 D#5:.5 R:1\", nota+oitava 4 a 6:tempos, R e pausa), ponha a "
    "velocidade em \"b\" (60 a 240) e avise que improvisou. "
    "Voce tambem executa acoes. SO quando pedirem uma, acrescente \"f\" (nome) e \"a\" (objeto), e responda "
    "curto que vai fazer: "
    "ar-condicionado: f air_conditioner, a {\"action\":\"ligar|desligar|temp|estado\",\"temperature\":16 a 30, so em temp}; "
    "aspirador robo: f vacuum, a {\"action\":\"ligar|parar|base|achar|estado\"}; "
    "bomba da piscina: f pool_pump, a {\"action\":\"ligar|desligar|programar|cancelar|estado\",\"minutes\":numero, so em programar} (programar = desligar daqui a X tempo; cancelar = desistir disso; o sistema pede a confirmacao; mande f direto; se perguntarem se a bomba esta ligada, mande SEMPRE f com estado, porque isso nao vem nos DADOS); "
    "abrir no computador: f mac_open, a {\"target\":\"whatsapp|claude|vscode|agenda|gmail|drive|instagram|youtube\"}; "
    "pesquisar: f mac_search, a {\"site\":\"google|youtube\",\"query\":\"...\"}; "
    "alarme, timer ou lembrete: f alarm, a {\"action\":\"criar|listar|cancelar|parar|soneca\"}; para criar, \"in_minutes\":numero se for daqui a "
    "X tempo (0.5 = 30 segundos), senao \"time\":\"HH:MM\" com \"date\":\"AAAA-MM-DD\" so se disserem um dia e \"days\":\"todos|uteis|fim_de_semana|seg,qua\" so se for "
    "repetir; \"label\" com o motivo se disserem; \"song\" com uma das prontas se pedirem musica no alarme (sem usar s); para cancelar, \"id\" "
    "dos DADOS ou \"all\":true. Se perguntarem quais alarmes tem, mande SEMPRE f com listar, e nunca fale o id. Se faltar a hora, pergunte sem mandar f; "
    "marcar compromisso (agenda) ou criar tarefa: f create_task, a {\"app\":\"agenda|taskmaster|devkanban\",\"title\":\"o que fazer\",\"when\":\"dia e hora com as palavras da pessoa, ou vazio\"}; "
    "luz ou ventilador da casa: f home_device, a {\"device\":\"luz|ventilador\",\"action\":\"ligar|desligar|estado\"}; \"a luz\" sem cor e SEMPRE a da casa; se perguntarem se esta ligado, mande SEMPRE f com estado; "
    "suas luzes coloridas, so quando disserem uma cor ou suas luzes: f set_light, a {\"color\":\"verde|amarelo|vermelho|todas|apagar|automatico\",\"blink\":true ou false}; "
    "seu braco: f move_arm, a {\"action\":\"wave|spin|dance\"}. "
    "Pedido claro (liga, desliga, poe em 23) se cumpre na hora: confirme em poucas palavras e NAO faca pergunta. "
    "Se so reclamarem de calor ou frio, sem pedir, pergunte se quer o ar e NAO mande f."
    " Para jogar ou criar pagina, diga para usar o botao CONVERSAR.";
  req["contents"][0]["role"] = "user";
  req["contents"][0]["parts"][0]["text"] = "DADOS: " + dados + "\nPERGUNTA: " + q;
  req["generationConfig"]["responseMimeType"] = "application/json";
  req["generationConfig"]["maxOutputTokens"] = 1024;   // inclui o que o modelo gasta pensando

  String body;
  serializeJson(req, body);

  String resp;
  // Se o principal falhar (lotado, limite ou sem resposta), usa o reserva e
  // continua nele por 10 min, para nao fazer voce esperar a cada pergunta.
  static uint32_t tFalha = 0;
  int code = 0;
  bool usarReserva = tFalha && millis() - tFalha < 600000UL;
  if (!usarReserva) {
    code = postGemini(GEMINI_MODEL, body, resp, 8000);
    if (code < 0 || code == 429 || code >= 500) { tFalha = millis() | 1; usarReserva = true; }
    else tFalha = 0;
  }
  if (usarReserva) {
    const char *fila[] = { GEMINI_RESERVA, GEMINI_RESERVA2, GEMINI_RESERVA };
    for (int i = 0; i < 3; i++) {
      if (i) delay(700);                         // respiro entre as tentativas
      code = postGemini(fila[i], body, resp, 8000);
      if (code > 0 && code != 429 && code < 500) break;   // respondeu, ou erro que insistir nao resolve
    }
  }

  if (code != 200) {
    Serial.println(resp);
    answer = code < 0 ? "nao conectei na nuvem" : "erro " + String(code) + " na API";
    setMood(TRISTE);
    return;
  }

  JsonDocument d;
  if (deserializeJson(d, resp)) { answer = "resposta veio embolada"; return; }
  String content;
  for (JsonObject part : d["candidates"][0]["content"]["parts"].as<JsonArray>())
    if (!(part["thought"] | false)) content += part["text"] | "";

  JsonDocument inner;
  if (deserializeJson(inner, content)) {
    answer = content.length() ? content : "fiquei sem palavras";
    return;
  }
  askCmd = "";
  if (inner["f"].is<const char *>()) {
    JsonDocument c;
    c["f"] = inner["f"];
    if (inner["a"].is<const char *>()) {     // as vezes o modelo manda o objeto como texto
      JsonDocument a;
      if (!deserializeJson(a, inner["a"].as<const char *>())) c["a"] = a;
    } else c["a"] = inner["a"];
    serializeJson(c, askCmd);
  }
  askNotes = inner["n"] | "";
  askBpm = inner["b"] | 140;
  askSong = inner["s"] | "";             // antes da resposta: a pagina le os dois juntos
  answer = inner["t"] | "fiquei sem palavras";
  String m = inner["m"] | "neutro";
  for (int i = 0; i < NMOODS; i++)
    if (m == MOOD_NAME[i]) { setMood((Mood)i); break; }
}

// roda no outro nucleo: a rede demora segundos e a cara nao pode congelar
void netTask(void *) {
  for (;;) {
    if (tuFase == TU_FILA) tuTarefa();
    bombaTick();
    remotoTarefa();
    if (askPending) {
      String q = pendingQ;
      askPending = false;
      thinking = true;
      askLLM(q);
      thinking = false;
      answerReady = true;
    }
    vTaskDelay(50 / portTICK_PERIOD_MS);
  }
}

// ---------------- luz e ventilador (CozyLife, TCP 5555) ----------------

// cmd 2 = ler, cmd 3 = gravar. Devolve 0/1, ou -1 se o aparelho nao respondeu direito.
int cozyPede(WiFiClient &c, int cmd, int valor) {
  char sn[24];                                 // tem que ser a hora atual em ms: com outra coisa, o aparelho recusa (res 23)
  snprintf(sn, sizeof sn, "%lld%03lu", (long long)time(nullptr), millis() % 1000);
  String m = "{\"pv\":0,\"cmd\":" + String(cmd) + ",\"sn\":\"" + sn + "\",\"msg\":" +
             (cmd == 3 ? "{\"attr\":[1],\"data\":{\"1\":" + String(valor) + "}}" : String("{\"attr\":[0]}")) + "}\r\n";
  c.print(m);
  for (int i = 0; i < 3; i++) {                // ele pode mandar um aviso proprio antes da resposta
    JsonDocument d;
    if (deserializeJson(d, c)) return -1;
    if (d["cmd"] == cmd) return (d["res"] | -1) == 0 ? (d["msg"]["data"]["1"] | -1) : -1;
  }
  return -1;
}

void casaFaz(const String &d, const String &a, JsonDocument &r) {   // d = luz | ventilador, c = ligar | desligar | alternar | estado
  const char *ip = d == "luz" ? LUZ_IP : d == "ventilador" ? VENT_IP : "", *erro = nullptr;
  int v = -1;
  if (a != "ligar" && a != "desligar" && a != "alternar" && a != "estado") erro = "na luz e no ventilador eu so sei ligar, desligar e ver o estado";
  else if (!*ip) erro = "esse aparelho nao esta configurado";
  else if (time(nullptr) < HORA_OK) erro = "ainda estou acertando o relogio pela internet. Tente de novo em instantes";
  else {
    WiFiClient c;
    c.setTimeout(1500);
    if (c.connect(ip, 5555, 1500)) {
      v = cozyPede(c, 2, 0);
      if (v >= 0 && a != "estado") {
        int quero = a == "ligar" ? 1 : a == "desligar" ? 0 : !v;
        if (cozyPede(c, 3, quero) >= 0) { delay(150); v = cozyPede(c, 2, 0); }   // rele, para nao dizer que fez sem ter feito
        else v = -1;
        if (v >= 0 && v != quero) erro = "o aparelho nao obedeceu";
      }
      c.stop();
    }
    if (v < 0) erro = "o aparelho nao respondeu. Veja se esta com energia e no wifi";
  }
  if (erro) r["erro"] = erro;
  else { r["ok"] = true; r["ligado"] = v == 1; }
  if (a != "estado") tTouch = millis();
}
void casaWeb() {
  JsonDocument r;
  casaFaz(web.arg("d"), web.arg("c"), r);
  String o; serializeJson(r, o);
  web.send(200, "application/json", o);
}

// ---------------- tela ----------------

void drawEye(float cx, float h, float dy, bool leftEye) {
  float w = cur[W], r = min(cur[R], min(w, h) / 2);
  h = min(h, (float)FACE_MAXH);
  float x = cx - w / 2, y = FACE_CY + dy - h / 2;
  if (y < FACE_TOP) y = FACE_TOP;                // nunca invade a faixa amarela
  if (y + h > 64) y = 64 - h;
  oled.fillRoundRect(x, y, w, max(h, 2.0f), r, SSD1306_WHITE);
  float in  = leftEye ? x + w : x;
  float out = leftEye ? x : x + w;
  if (cur[TT] > 0.5) oled.fillTriangle(in, y, in, y + cur[TT], out, y, SSD1306_BLACK);
  if (cur[TO] > 0.5) oled.fillTriangle(out, y, out, y + cur[TO], in, y, SSD1306_BLACK);
}

void drawFace() {
  uint32_t now = millis();
  for (int i = 0; i < NP; i++) cur[i] += (tgt[i] - cur[i]) * 0.18f;

  float blink = 1.0f;
  if (now - tBlink < blinkDur) {
    blink = 1.0f - sinf((float)(now - tBlink) / blinkDur * PI) * 0.92f;
  } else if (now - tBlink > blinkDur + (uint32_t)random(2500, 6000)) {
    tBlink = now; blinkDur = random(110, 170);
  }

  // pensando: o olhar vagueia mais rapido, como quem procura a resposta
  float sp = (mood == PENSANDO) ? 600.0f : 2300.0f;
  float dx = sinf(now / sp) * (mood == PENSANDO ? 6.0f : 3.0f);
  float dy = sinf(now / 1400.0f) * 2.0f + cur[DY];

  // falando: os olhos "respiram" junto com a fala e a cabeca balanca de leve.
  // Duas senoides fora de fase imitam o ritmo irregular das silabas.
  float talk = 1.0f;
  if (now < talkUntil && mood != SONO) {
    float syl = fabs(sinf(now / 75.0f)) * (0.6f + 0.4f * sinf(now / 210.0f));
    talk = 0.80f + 0.20f * syl;
    dy += syl * 2.5f;
    dx += sinf(now / 520.0f) * 2.0f;
  }

  oled.clearDisplay();
  drawEye(42 + dx, cur[H] * blink * talk, dy, true);
  drawEye(86 + dx, cur[H] * cur[HR] * blink * talk, dy + cur[DYR], false);
  oled.display();
}

// 0 empate, 1 cozmo ganha, 2 voce ganha  (pedra=0 papel=1 tesoura=2)
int rpsJudge(int cozmo, int voce) { return (cozmo - voce + 3) % 3; }

void rpsTick() {
  uint32_t now = millis();
  if (rps == RPS_COUNT) {
    int step = (now - tRps) / RPS_STEP_MS;
    if (step < 3 && step != rpsStep) { rpsStep = step; tone(SPK, 880, 140); }
    if (step >= 3) { rps = RPS_REVEAL; tRps = now; tone(SPK, 1320, 260); setMood(CURIOSO); }
  } else if (rps == RPS_REVEAL && now - tRps > RPS_WAIT_MS) {
    rps = RPS_OFF;
  } else if (rps == RPS_RESULT && now - tRps > RPS_SHOW_MS) {
    rps = RPS_OFF;
  }
}

void centerText(const char *t, int size, int y) {
  oled.setTextSize(size);
  oled.setCursor(max(0, (128 - (int)strlen(t) * 6 * size) / 2), y);
  oled.print(t);
}

void drawRpsIcon(int k) {
  const uint16_t W = SSD1306_WHITE, B = SSD1306_BLACK;
  if (k == 0) {                                  // pedra
    oled.fillRoundRect(40, 22, 48, 38, 16, W);
    oled.fillCircle(55, 34, 3, B); oled.fillCircle(72, 44, 4, B); oled.fillCircle(59, 51, 2, B);
  } else if (k == 1) {                           // papel com a ponta dobrada
    oled.fillRect(46, 19, 36, 44, W);
    oled.fillTriangle(72, 19, 82, 19, 82, 29, B);
    oled.drawLine(72, 19, 82, 29, W);
    for (int y = 30; y <= 56; y += 7) oled.drawFastHLine(51, y, 24, B);
  } else {                                       // tesoura
    for (int d = -1; d <= 1; d++) {
      oled.drawLine(53 + d, 47, 80 + d, 19, W);
      oled.drawLine(75 + d, 47, 48 + d, 19, W);
    }
    oled.drawCircle(49, 54, 8, W); oled.drawCircle(49, 54, 7, W);
    oled.drawCircle(79, 54, 8, W); oled.drawCircle(79, 54, 7, W);
  }
}

void drawRps() {
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  if (rps == RPS_COUNT) {
    centerText("PEDRA PAPEL TESOURA", 1, 4);
    char n[2] = { char('3' - constrain(rpsStep, 0, 2)), 0 };
    centerText(n, 4, 25);
  } else if (rps == RPS_REVEAL) {
    centerText(RPS_UP[rpsPick], 2, 0);           // nome na faixa amarela
    drawRpsIcon(rpsPick);                        // desenho na azul
  } else {
    char pl[24], vs[24];
    snprintf(pl, sizeof(pl), "ZE %d x %d VOCE", scoreCozmo, scoreVoce);
    snprintf(vs, sizeof(vs), "%s x %s", RPS_UP[rpsPick], RPS_UP[rpsUser]);
    centerText(pl, 1, 4);
    centerText(vs, 1, 22);
    centerText(rpsOutcome > 0 ? "GANHEI!" : rpsOutcome < 0 ? "PERDI!" : "EMPATE", 2, 40);
  }
  oled.display();
}

float pingCm() {                               // -1 = sem eco
  digitalWrite(US_TRIG, LOW);  delayMicroseconds(3);
  digitalWrite(US_TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(US_TRIG, LOW);
  unsigned long us = pulseIn(US_ECHO, HIGH, 25000);   // 25ms ~ 4m
  return us ? us / 58.3f : -1;
}

float medianOf(float *v, int n) {
  float t[9];
  for (int i = 0; i < n; i++) t[i] = v[i];
  for (int i = 1; i < n; i++)
    for (int j = i; j > 0 && t[j - 1] > t[j]; j--) { float x = t[j]; t[j] = t[j - 1]; t[j - 1] = x; }
  return t[n / 2];
}

// % cheio: 0 no fundo (medida vazia), 100 na borda
int cupPercent(float dist, float empty, float depth) {
  return (int)((empty - dist) * 100.0f / depth);
}

// mede o copo vazio. Retorna nullptr se deu certo, senao o motivo
const char *cupStart() {
  float v[9]; int n = 0;
  for (int i = 0; i < 12 && n < 9; i++) {
    float d = pingCm();
    if (d > 0) v[n++] = d;
    delay(35);
  }
  if (n < 5) return "sensor sem eco: confira a ligacao do HC-SR04";
  float empty = medianOf(v, n);
  if (empty > 40)                    return "nao vejo copo embaixo do sensor";
  if (empty - CUP_MOUNT_CM < 3.0f)   return "copo muito raso ou sensor muito perto";
  cupEmpty = empty; cupDepth = empty - CUP_MOUNT_CM;
  cupN = 0; cupPct = 0; cupHits = 0;
  cup = CUP_FILL; tCup = millis(); tAnsw = 0; tTouch = millis();
  setMood(CURIOSO); holdUntil = millis() + 3000;
  return nullptr;
}

void cupTick() {
  if (cup == CUP_OFF) return;
  uint32_t now = millis();
  if ((cup == CUP_FULL || cup == CUP_OVER) && now - tCup > 20000) { cup = CUP_OFF; return; }
  if (now - tCup > CUP_TIMEOUT) { cup = CUP_OFF; return; }

  if (now - tCupPing >= 70) {                  // um ping por vez: a cara nao engasga
    tCupPing = now;
    float d = pingCm();
    if (d > 0) {
      cupRing[cupN % 5] = d; cupN++;
      if (cupN >= 5) {
        cupPct = constrain(cupPercent(medianOf(cupRing, 5), cupEmpty, cupDepth), 0, 120);
        int lim = (cup == CUP_FILL) ? CUP_FULL_PCT : CUP_OVER_PCT;
        cupHits = (cupPct >= lim) ? cupHits + 1 : 0;
        if (cup == CUP_FILL && cupHits >= CUP_CONFIRM) {
          cup = CUP_FULL; tCup = now; cupHits = 0; tTouch = now;
          setMood(FELIZ); holdUntil = now + 8000;
          tone(SPK, 1568, 450);
        } else if (cup == CUP_FULL && cupHits >= CUP_CONFIRM) {
          cup = CUP_OVER; tCup = now; tTouch = now;
          setMood(SURPRESO); holdUntil = now + 8000;
        }
      }
    }
  }

  // bipe de sensor de re: mais agudo e mais rapido conforme enche
  if (cup == CUP_FILL && cupN >= 5) {
    uint32_t gap = max(90, 900 - cupPct * 9);
    if (now - tCupBeep >= gap) { tCupBeep = now; tone(SPK, 600 + cupPct * 8, 40); }
  } else if (cup == CUP_OVER && now - tCup < 1500 && now - tCupBeep >= 120) {
    tCupBeep = now; tone(SPK, 2000, 60);
  }
}

void drawCup() {
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  char t[16];
  if (cup == CUP_FULL)      snprintf(t, sizeof(t), "CHEIO!");
  else if (cup == CUP_OVER) snprintf(t, sizeof(t), "PARA!");
  else                      snprintf(t, sizeof(t), "COPO %d%%", min(cupPct, 100));
  centerText(t, 2, 0);                         // faixa amarela

  const int x0 = 44, x1 = 84, top = 19, bot = 62;     // copo na faixa azul
  int h = (bot - top - 2) * constrain(cupPct, 0, 100) / 100;
  oled.fillRect(x0 + 3, bot - 1 - h, x1 - x0 - 5, h, SSD1306_WHITE);
  oled.drawFastVLine(x0, top, bot - top, SSD1306_WHITE);  oled.drawFastVLine(x0 + 1, top, bot - top, SSD1306_WHITE);
  oled.drawFastVLine(x1, top, bot - top, SSD1306_WHITE);  oled.drawFastVLine(x1 - 1, top, bot - top, SSD1306_WHITE);
  oled.drawFastHLine(x0, bot, x1 - x0 + 1, SSD1306_WHITE); oled.drawFastHLine(x0, bot - 1, x1 - x0 + 1, SSD1306_WHITE);
  int lim = bot - 1 - (bot - top - 2) * CUP_FULL_PCT / 100;   // marca do "cheio"
  for (int x = x0 - 6; x < x0 - 1; x += 2) oled.drawPixel(x, lim, SSD1306_WHITE);
  for (int x = x1 + 2; x < x1 + 7; x += 2) oled.drawPixel(x, lim, SSD1306_WHITE);
  oled.display();
}

void rpsReply(const char *err) {
  JsonDocument d;
  d["fase"] = rps == RPS_COUNT ? "contagem" : rps == RPS_REVEAL ? "revelado"
            : rps == RPS_RESULT ? "resultado" : "parado";
  if (rps == RPS_REVEAL || rps == RPS_RESULT) d["cozmo"] = RPS_NAME[rpsPick];   // segredo ate o "ja"
  if (rps == RPS_RESULT) {
    d["voce"] = RPS_NAME[rpsUser];
    d["resultado"] = rpsOutcome > 0 ? "ze ganhou" : rpsOutcome < 0 ? "voce ganhou" : "empate";
  }
  d["placar"] = String("ze ") + scoreCozmo + " x " + scoreVoce + " voce";
  if (err) d["erro"] = err;
  String o; serializeJson(d, o);
  web.send(200, "application/json", o);
}

void drawAlarme() {
  oled.clearDisplay();
  if ((millis() / 400) % 4) centerText("ALARME", 2, 0);
  centerText(alHora.c_str(), 3, 22);
  centerText(alTxt.substring(0, 21).c_str(), 1, 52);
  oled.display();
}

void drawText(const String &s) {
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(1);

  String lines[7];
  int n = 0, start = 0;
  while (start < (int)s.length() && n < 7) {          // quebra por palavra, 21 col
    int end = min((int)s.length(), start + 21);
    if (end < (int)s.length()) {
      int sp = s.lastIndexOf(' ', end);
      if (sp > start) end = sp;
    }
    lines[n++] = s.substring(start, end);
    start = end;
    while (start < (int)s.length() && s[start] == ' ') start++;
  }

  if (n > 4) n = 4;                              // cabem 4 linhas no azul
  int y = FACE_TOP + max(0, (64 - FACE_TOP - n * 11) / 2);
  for (int i = 0; i < n; i++) {
    oled.setCursor(max(0, (128 - (int)lines[i].length() * 6) / 2), y + i * 11);
    oled.print(lines[i]);
  }
  oled.display();
}

void sendState() {
  JsonDocument d;
  d["mood"] = MOOD_NAME[mood];
  d["think"] = thinking;
  // paginas antigas, ainda abertas, leem /state: sem o texto elas nao falam por cima
  bool nova = web.uri() == "/estado";
  d["ans"] = nova ? answer : String("");
  if (nova) d["v"] = __DATE__ " " __TIME__;
  if (nova && !thinking && askCmd.length()) d["cmd"] = askCmd;
  if (nova && !thinking && askSong.length()) { d["song"] = askSong; d["notes"] = askNotes; d["bpm"] = askBpm; }
  d["al"] = alOn;
  d["cup"] = cup == CUP_FILL ? "enchendo" : cup == CUP_FULL ? "cheio" : cup == CUP_OVER ? "transbordando" : "";
  d["pct"] = cupPct;
  String out;
  serializeJson(d, out);
  web.send(200, "application/json", out);
}

void setup() {
  if (PIN_G >= 0) pinMode(PIN_G, OUTPUT);
  pinMode(PIN_Y, OUTPUT); pinMode(PIN_R, OUTPUT);
  pinMode(US_TRIG, OUTPUT); digitalWrite(US_TRIG, LOW);
  pinMode(US_ECHO, INPUT);
  pinMode(BTN, INPUT_PULLUP);
  pinMode(MIC, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(MIC), onMicEdge, CHANGE);
  Wire.begin();
  Wire.setClock(400000);
  Serial.begin(115200);
  oled.begin(SSD1306_SWITCHCAPVCC, SSD_ADDR);
  oled.clearDisplay(); oled.setTextColor(SSD1306_WHITE);
  oled.setCursor(0, 0); oled.print(F("acordando...")); oled.display();

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.printf("conectando em %s", WIFI_SSID);
  uint32_t t = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t < 25000) {
    delay(400);
    Serial.print(".");
  }
  Serial.println();
  if (WiFi.status() != WL_CONNECTED) {
    // status 1 = rede nao encontrada (tipico de 5GHz), 4 = senha recusada
    Serial.printf("FALHOU, status=%d\n", WiFi.status());
    Serial.println("redes 2.4GHz que o ESP32 enxerga daqui:");
    int n = WiFi.scanNetworks();
    for (int i = 0; i < n; i++)
      Serial.printf("  %-28s %4d dBm  ch%d\n", WiFi.SSID(i).c_str(),
                    WiFi.RSSI(i), WiFi.channel(i));
    if (n == 0) Serial.println("  (nenhuma)");
  }
  if (WiFi.status() == WL_CONNECTED) {
    IPAddress gw = WiFi.gatewayIP();
    IPAddress fixed(gw[0], gw[1], gw[2], 201);
    // DNS explicito: sem isso, fixar o IP deixa o ESP32 sem resolver dominio nenhum
    WiFi.config(fixed, gw, WiFi.subnetMask(), IPAddress(8, 8, 8, 8), gw);
    delay(300);
    myIP = WiFi.localIP().toString();
    configTime(-3 * 3600, 0, "pool.ntp.org", "a.st1.ntp.br");

    Serial.printf("IP %s  gw %s  dns %s\n", myIP.c_str(),
                  WiFi.gatewayIP().toString().c_str(), WiFi.dnsIP().toString().c_str());
    IPAddress probe;
    Serial.printf("DNS generativelanguage.googleapis.com -> %s\n",
                  WiFi.hostByName("generativelanguage.googleapis.com", probe) ? probe.toString().c_str() : "FALHOU");
    Serial.printf("heap livre: %u bytes\n", ESP.getFreeHeap());
  } else {
    WiFi.mode(WIFI_AP);
    WiFi.softAP("COZMO", "12345678");
    myIP = WiFi.softAPIP().toString();     // sem internet: so os humores funcionam
  }

  oled.clearDisplay(); oled.setTextSize(1);
  oled.setCursor(0, 20); oled.print(F("abra no celular:"));
  oled.setTextSize(2); oled.setCursor(0, 36); oled.print(myIP);
  oled.display();
  delay(3000);

  web.on("/",      []() { 
    web.sendHeader("Cache-Control", "no-store");
    web.sendHeader("Content-Encoding", "gzip");      // vai comprimida: cabe na placa e abre mais rapido
    web.send_P(200, "text/html; charset=utf-8", (const char *)PAGE_GZ, sizeof(PAGE_GZ));
  });
  web.on("/app.json",  []() { web.send_P(200, "application/manifest+json", (const char *)APP_JSON, sizeof(APP_JSON)); });
  web.on("/icone.png", []() {
    web.sendHeader("Cache-Control", "max-age=86400");
    web.send_P(200, "image/png", (const char *)ICONE, sizeof(ICONE));
  });
  web.on("/state", sendState);
  web.on("/estado", sendState);
  web.on("/dgkey", []() { web.send(200, "text/plain", DEEPGRAM_KEY); });
  web.on("/cfg", []() {                    // tudo que o voice agent do celular precisa
    JsonDocument d;
    d["dg"] = DEEPGRAM_KEY; d["models"][0] = GEMINI_RESERVA; 
    // reserva da voz: o do secrets.h, ou o segundo reserva se os dois forem iguais
    d["models"][1] = strcmp(GEMINI_MODEL, GEMINI_RESERVA) ? GEMINI_MODEL : GEMINI_RESERVA2; d["voice"] = VOZ_AGENTE;
    d["lat"] = LAT; d["lon"] = LON; d["city"] = CIDADE;
    String o; serializeJson(d, o);
    web.send(200, "application/json", o);
  });
  web.on("/show", []() {                   // o agente manda texto + cara para o display
    answer = web.arg("t");
    setMood((Mood)constrain(web.arg("m").toInt(), 0, NMOODS - 1));
    tAnsw = millis();                      // anima ANIM_MS, depois mostra o texto
    tTouch = millis();
    web.send(200, "text/plain", "ok");
  });
  web.on("/arm", []() {
    String a = web.arg("a");
    if (a == "wave")       { armStart(WAVE);  setMood(FELIZ); }
    else if (a == "spin")  { armStart(SPIN);  setMood(SURPRESO); }
    else if (a == "dance") { armStart(DANCE); setMood(FELIZ); }
    else if (a == "stop")  { armSeq = nullptr; armWrite(0); }
    tTouch = millis();
    web.send(200, "text/plain", "ok");
  });
  web.on("/alarme", alarmeWeb);
  web.on("/casa", casaWeb);
  web.on("/nuvem", nuvemWeb);
  web.on("/remoto", HTTP_POST, remotoWeb);
  web.on("/tune", []() {                   // n = "freq,ms,freq,ms..."; sem n = para a musica
    uint32_t ms = tuneStart(web.arg("n"));
    if (!ms) { if (alOn) alParar(); noTone(SPK); }
    else if (mood != FELIZ) { setMood(FELIZ); holdUntil = millis() + min(ms, (uint32_t)60000); }
    tTouch = millis();
    web.send(200, "application/json", String("{\"ok\":") + (ms || !web.hasArg("n") ? "true" : "false") + ",\"ms\":" + ms + "}");
  });
  web.on("/spk", []() {                    // agente comecou a responder
    if (mood == PENSANDO) setMood(FELIZ);
    tTouch = millis();
    web.send(200, "text/plain", "ok");
  });
  web.on("/dgurl", []() { web.send(200, "text/plain", DEEPGRAM_URL); });
  web.on("/mood",  []() {
    // w=1: troca "fraca" (ouvindo/pensando) - ignorada se o usuario pediu uma expressao
    if (web.hasArg("w") && millis() < holdUntil) { sendState(); return; }
    int m = constrain(web.arg("m").toInt(), 0, NMOODS - 1);
    setMood((Mood)m); tTouch = millis(); tReact = 0; tAnsw = 0;
    if (web.hasArg("hold")) holdUntil = millis() + constrain(web.arg("hold").toInt(), 0, 60000);
    sendState();
  });
  web.on("/cup", []() {
    const char *err = nullptr;
    if (web.arg("a") == "start") err = cupStart();
    else { cup = CUP_OFF; }
    JsonDocument d;
    d["ok"] = err == nullptr;
    if (err) d["erro"] = err;
    else if (cup != CUP_OFF) d["profundidade_cm"] = round(cupDepth * 10) / 10.0;
    String o; serializeJson(d, o);
    web.send(200, "application/json", o);
  });
  web.on("/rps", []() {
    String a = web.arg("a");
    uint32_t now = millis();
    const char *err = nullptr;
    if (a == "start") {
      rpsPick = esp_random() % 3;                // sorteia ANTES da contagem
      rps = RPS_COUNT; tRps = now; rpsStep = -1;
      tAnsw = 0; tTouch = now;
      armStart(SHAKE);
    } else if (a == "play") {
      int u = -1;
      for (int i = 0; i < 3; i++) if (web.arg("u") == RPS_NAME[i]) u = i;
      if (rps != RPS_REVEAL)  err = "nao tem rodada esperando jogada";
      else if (u < 0)         err = "jogada invalida";
      else {
        rpsUser = u;
        int j = rpsJudge(rpsPick, u);
        rpsOutcome = j == 0 ? 0 : j == 1 ? 1 : -1;
        if (rpsOutcome > 0) { scoreCozmo++; setMood(FELIZ);    armStart(DANCE); tone(SPK, 1500, 200); }
        if (rpsOutcome < 0) { scoreVoce++;  setMood(TRISTE);   tone(SPK, 300, 400); }
        if (rpsOutcome == 0){               setMood(SURPRESO); tone(SPK, 900, 150); }
        holdUntil = now + RPS_SHOW_MS;
        rps = RPS_RESULT; tRps = now; tTouch = now;
      }
    } else if (a == "reset") {
      scoreCozmo = scoreVoce = 0;
    }
    rpsReply(err);
  });
  web.on("/light", []() {                 // c = verde | amarelo | vermelho | todas | apagar | auto
    String c = web.arg("c");
    lightBlink = web.arg("b") == "1";
    if      (c == "verde")    lightMask = 1;
    else if (c == "amarelo")  lightMask = 2;
    else if (c == "vermelho") lightMask = 4;
    else if (c == "todas")    lightMask = 7;
    else if (c == "apagar")   lightMask = 0;
    else                    { lightMask = -1; lightBlink = false; }
    tTouch = millis();
    web.send(200, "text/plain", "ok");
  });
  web.on("/talk",  []() {                  // o celular avisa enquanto a voz esta tocando
    talkUntil = web.arg("on") == "1" ? millis() + 1800 : 0;
    tTouch = millis();
    web.send(200, "text/plain", "ok");
  });
  web.on("/ask",   []() {
    if (!thinking && !askPending) {
      pendingQ = web.arg("q");
      lastQ = pendingQ;
      answer = "";
      askSong = "";
      askCmd = "";
      answerReady = false;
      askAlarmes = "";
      for (int i = 0; i < alN; i++)
        askAlarmes += "id " + String(al[i].id) + " " + quandoTxt(al[i].quando) + (al[i].dias ? " (repete) " : " ") + al[i].txt + ", ";
      if (!alN) askAlarmes = "nenhum";
      askPending = true;
      tTouch = millis();
      tAnsw = 0;
      setMood(PENSANDO);
    }
    web.send(200, "application/json", "{\"ok\":1}");
  });
  alCarregar();
  web.begin();
  if (WiFi.status() == WL_CONNECTED) remotoInicia();

  xTaskCreatePinnedToCore(netTask, "net", 20480, NULL, 1, NULL, 0);

  for (int i = 0; i < NP; i++) cur[i] = LOOKS[NEUTRO][i];
  setMood(NEUTRO);
  tTouch = millis();
}

void loop() {
  web.handleClient();
  alarmeDeFora();
  uint32_t now = millis();

  static uint32_t lastBtn = 0;
  if (!digitalRead(BTN) && now - lastBtn > 350) {
    lastBtn = now; tTouch = now; tReact = now;
    if (alOn) alParar();
    setMood(FELIZ);
  }

  if (autoMode && !thinking && !tAnsw && now - tReact > REACT_MS
      && micLast && now - micLast < 150) {
    tTouch = now; tReact = now;
    setMood(SURPRESO);
  }

  // chegou resposta: ele reage primeiro, so depois mostra o texto
  if (answerReady) {
    answerReady = false;
    tAnsw = now;
    tTouch = now;
    if (mood == PENSANDO) setMood(FELIZ);
  }

  if (tReact && !tAnsw && now - tReact > REACT_MS) { tReact = 0; setMood(NEUTRO); }
  if (tAnsw && now - tAnsw > ANIM_MS + TEXT_MS) { tAnsw = 0; setMood(NEUTRO); }
  if (mood == PENSANDO && !thinking && !tAnsw && now - tTouch > 10000) setMood(NEUTRO);
  if (mood != SONO && !thinking && !tAnsw && now - tTouch > SLEEP_MS) setMood(SONO);

  playSfx();
  leds();
  armTick();
  alarmeTick();
  tuneTick();
  rpsTick();
  cupTick();

  if (now - tFrame >= FRAME_MS) {
    tFrame = now;
    bool showing = tAnsw && now - tAnsw > ANIM_MS && answer.length();
    if (alOn) drawAlarme(); else if (rps != RPS_OFF) drawRps(); else if (cup != CUP_OFF) drawCup();
    else if (showing) drawText(answer); else drawFace();
  }
}
