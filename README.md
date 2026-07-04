# Telemetria F1 2025

Applicazione **locale** per ricevere, visualizzare e analizzare la telemetria UDP di **F1 2025** da Xbox/PC.

Funziona interamente in locale — nessun cloud, nessun account, nessun dato condiviso.

---

## Requisiti

- **Python 3.9+** (verifica con `python3 --version`)
- **git** (per auto‑update)
- **F1 2025** su Xbox o PC con telemetria UDP attiva

## Installazione

```bash
# 1. Clona il repository
git clone https://github.com/giorgiocalleri/telemetria.git
cd telemetria

# 2. Avvia (installa dipendenze automaticamente)
chmod +x run.sh
./run.sh
```

L'applicazione si apre automaticamente nel browser su `http://localhost:5005`.

## Aggiornamenti

L'app **si aggiorna da sola** a ogni avvio — `run.sh` controlla automaticamente se c'è una nuova versione su GitHub ed esegue `git pull` prima di partire.

Per forzare un aggiornamento manuale:

```bash
git pull
./run.sh
```

## Configurazione Xbox

1. Avvia F1 2025 su Xbox
2. Vai a **Impostazioni → Telemetria**
3. Attiva **UDP Telemetry**
4. Imposta **UDP IP Address** = IP del tuo Mac (mostrato all'avvio)
5. Imposta **UDP Port** = `20777`
6. Imposta **Send Rate** = 60 Hz (o 120 Hz)
7. Imposta **UDP Format** = 2025

L'app ascolta su `0.0.0.0:20777` automaticamente.

## Struttura

```
telemetria/
├── app.py                  # Entry point Flask + SocketIO
├── run.sh                  # Launcher con auto‑update
├── exporter.py             # Esportazione CSV/JSON
├── race_assistant.py       # Analisi strategica live
├── session_manager.py      # Gestione sessioni
├── udp_listener.py         # Listener UDP in thread separato
├── database/
│   └── manager.py          # SQLite thread‑safe con batch insert
├── packet_parser/
│   ├── header.py           # Parsing header UDP
│   ├── types.py            # Label, codici, helper
│   ├── utils.py            # Lettura array binari
│   └── packets/            # 16 parser pacchetti F1 2025
└── templates/
    └── index.html          # Frontend completo (HQ)
```

## Utilizzo

| Comando | Effetto |
|---|---|
| `./run.sh` | Avvia con auto‑update e verifica dipendenze |
| `python3 app.py` | Avvio diretto senza auto‑update |
| `git pull && ./run.sh` | Forza aggiornamento e avvia |

## Esportazione dati

Dalla schermata **ESPORTA** puoi:

- Selezionare sessione, giri, formato (CSV/JSON)
- Filtrare per gruppi di dati: telemetria base, stato vettura, danni, tempi giro
- Includere **riepilogo AI** con analisi automatica (consumo carburante, degrado gomme, velocità media)
- Scaricare il file direttamente o copiare l'anteprima

I file esportati sono pronti per essere analizzati con ChatGPT, Claude o qualsiasi tool dati.

## Dashboard live

- Velocità, marcia, RPM, acceleratore, freno, DRS
- Temperature gomme (superficie + interna per ogni ruota)
- Temperatura freni e usura gomme
- Danni meccanici (alettori, motore, cambio, fault)
- Classifica live con tutte le vetture
- Race Assistant con analisi strategica (carburante, gomme, pit window, undercut/overcut)
- Vista **RACE** dedicata per sessioni gara con grafici consumo e degrado

## Sessione gara

Quando inizia una sessione di tipo **Gara** o **Gara Sprint**, la UI attiva automaticamente una vista dedicata con:

- Classifica ingrandita
- Race Assistant potenziato
- Pannello strategia
- Grafico consumo carburante e degrado gomme

## Licenza

MIT
