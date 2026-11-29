# KI-DJ aus 20 Tracks: Machbarkeit für Dreamtelligence Studio

Stand 18.11.2026. Recherche, kein Implementierungsauftrag und kein Hörtest mit Nutzertracks. Produktseiten sind Funktionsbeschreibungen, keine unabhängigen Qualitätsbenchmarks.

## Urteil

Ein automatisch gerendertes, durchgehendes DJ-Set aus 20 Dateien ist technisch realistisch. Ein musikalisch guter Vorschlag mit kontrollierbaren Übergängen ist ein sinnvolles Produktziel. Ein universell verlässlicher Ersatz für einen guten DJ, unabhängig von Genre und Tracks, ist durch die recherchierten Quellen nicht belegt.

Meine Einschätzung: House/Techno mit stabilem Beat und brauchbaren Mixabschnitten ist der geeignetste Einstieg. Vocalreicher Pop, wechselndes Tempo, ungewöhnliche Taktarten und große Stil-/BPM-Sprünge brauchen mehr Reparatur und menschliche Abnahme. Das ist eine technische Einschätzung aus den dokumentierten Grenzen, keine gemessene Erfolgsquote für unser Studio.

## Was es bereits gibt

- **DJ.Studio Harmonize:** Trackreihenfolge nach BPM/Tonart, automatische Übergangspositionen, Übergangslänge/-stil und Tempo-Sync; Übergänge bleiben editierbar. Die aktuelle Dokumentation grenzt den automatischen Vorschlag von einem fertig ausproduzierten Mix ab. Kein frei einbindbares offenes KI-Modell oder nachgewiesenes Studio-SDK. [Harmonize-Dokumentation](https://help.dj.studio/en/articles/7878402-harmonize-previously-automix).
- **djay Automix:** automatische/manuelle Mixpunkte, Track-Matching und Übergangseffekte. Der automatische Übergangsstil wird laut Anleitung zufällig gewählt; das ist keine Garantie eines kontextbewussten LLM-Planers. [Offizielles Handbuch](https://help.algoriddim.com/user-manual/djay-pro-mac/mixing-basics/using-automix).
- **Mixxx Auto DJ:** offenes Referenzsystem für Beat-/Cue-basierte Wiedergabe und Übergänge mit Intro/Outro-Cues; kein belegter autonomer dramaturgischer Musik-Agent. [Offizielles Handbuch](https://manual.mixxx.org/2.5/en/chapters/djing_with_mixxx.html#auto-dj-automate-your-mix).

## Passende Analysebausteine

| Baustein | Aufgabe / Grenzen | Lizenzbefund aus Primärquelle |
|---|---|---|
| **Beat This!** | Beat- und Downbeat-Zeitpunkte als Grundraster; noch keine Wahl guter Mixphrasen. Mehrere Dateien können verarbeitet werden. | Repository erklärt Code **und veröffentlichte Gewichte** ausdrücklich als MIT; weist zusätzlich auf Rechte am Trainingsmaterial hin. [Projekt](https://github.com/CPJKU/beat_this#license). |
| **all-in-one / allin1** | BPM, Beats, Downbeats, Abschnittsgrenzen und Labels wie Intro, Verse, Chorus, Bridge, Outro. Kandidat für die im Studio fehlende Strukturinformation. Pop-Strukturlabels sind nicht automatisch zuverlässige EDM-Drop-/Build-up-Labels. | Code MIT; offizieller [HF-Gewichtsspeicher](https://huggingface.co/taejunkim/allinone) ist als MIT gekennzeichnet. madmom/Demucs und weitere Abhängigkeiten separat inventarisieren. [Projekt/Outputs](https://github.com/mir-aidj/all-in-one). |
| **Essentia** | Tonart, Tonalität, Energie-/Klangmerkmale und optionale Musikklassifikation. Für das Projekt vorhandene Basismerkmale wiederverwenden; Tonart/BPM sind Schätzungen, keine Wahrheit. | UPF dokumentiert AGPL und eine kommerzielle Lizenzoption; vortrainierte UPF-Modelle ausdrücklich CC BY-NC-SA 4.0 bzw. proprietär auf Anfrage. Eine Bibliothekslizenz erlaubt nicht pauschal alle Gewichte. [Lizenzseite](https://essentia.upf.edu/licensing_information.html). |
| **CLAP, optional** | Audio-/Text-Embeddings für Klangähnlichkeit und Suchbegriffe wie „dunkler, perkussiver“. Kein Beat-, Cue- oder Übergangsgütemodell; grobe Semantik ersetzt keine Taktanalyse. | LAION-Repository CC0; konkreter offizieller Checkpoint `laion/clap-htsat-unfused` Apache-2.0. Gewichtsrevision einzeln festhalten. [Code](https://github.com/LAION-AI/CLAP), [Modellkarte](https://huggingface.co/laion/clap-htsat-unfused). |

Ein Sprachmodell kann über diese Messdaten und vorgeschlagene Cue-Punkte planen: Reihenfolge, Energieverlauf, Übergangstechnik, erlaubte Tempoänderung und Automationsparameter. Ein Text-LLM allein hört den gerenderten Mix nicht und ersetzt weder diese Analysen noch den Audioprozessor. Ein bestimmter Modellname garantiert keine gute Musikauswahl.

## Besonders passende neue Forschung: DJustify

[DJustify](https://arxiv.org/html/2610.33434v1), Preprint vom 24.10.2026, nutzt **Qwen3.6-35B-A3B** lokal in 4 Bit auf einer 48-GB-GPU als Planer. Ablauf: Vorschlagen → Audio rendern → akustisch prüfen → reparieren. Die Prüfungen umfassen geschnittene Gesangsphrasen, Vocal-Kollisionen, Energielöcher und ungeeignete Einsätze.

Die Qualitätsaussage braucht Kontext: Bei zwölf Trackpaaren mit 103 Hörern lagen einzelne KI-Übergänge bei 5,6/10, der menschliche DJ bei 6,7/10; der Unterschied war signifikant. Der Set-Test nutzte **dreiminütige Sets**, 99 Hörer und drei Story-Vorgaben; dort gab es keinen nachweisbaren Abstand zum menschlichen Vergleich. Das beweist keine Gleichwertigkeit für einstündige Sets mit unseren 20 Tracks. Der Hauptgewinn kam aus der Cue-Wahl. [Code](https://github.com/ddman1101/DJustify) und [Demos](https://jamie930625.github.io/djustify/) sind veröffentlicht; der Repositorytitel nennt eine ICASSP-2027-Einreichung, keine bestätigte Annahme. Code-/Modell-/Datenrechte vor einer Übernahme einzeln prüfen.

## Was unser Studio dafür bräuchte

Nach aktuellem Projektabgleich: vorhandene Beat-/Tonart-/Stem-Analyse sowie Stretching und Effektverarbeitung sind nutzbare Einzelbausteine. Noch daraus zu entwickeln und nachzuweisen: Strukturanalyse, vollständige Set-Timeline, Übergangskandidaten, globaler Reihenfolgeplan und zeitabhängige Parameterautomation für beide Tracks. Die separate Echtzeit-Effektvorschau ist noch keine DJ-Mix-Engine.

1. **Pro Track einmal analysieren und cachen:** Grid, erster Downbeat, Tempoverlauf, Tonart mit Unsicherheit, grobe Energie, Gesangsaktivität und Strukturbereiche. Bei widersprüchlichen Analysen Nachprüfung statt blindem Mittelwert.
2. **Mixpunkte im ganzen Track suchen:** nicht nur Dateianfang/-ende. 8/16/32-Takt-Kandidaten und musikalische Abschnittswechsel prüfen, Gesangsphrasen und wichtige Drops erhalten.
3. **20 Tracks global planen:** Bei freier Reihenfolge sind 380 gerichtete Trackpaare möglich; daraus folgen nicht automatisch 380 teure Modellaufrufe. Erst mit günstigen Merkmalen aussortieren. Setdauer, Opener/Closer, Spannungsbogen, Tempoänderungsgrenzen und unerwünschte Wiederholungen als Constraints verwenden.
4. **Übergänge als ausführbare Pläne:** Ein-/Ausstieg, Überlappung, Tempo-/Gain-Kurven, Bassübergabe, Filter, Echo-Out oder kurzer Cut. Stems nur dort nutzen, wo sie Vocal-/Basskollisionen wirklich verbessern; keine pauschale Stem-Trennung sämtlicher Volltracks voraussetzen.
5. **Kurze Alternativen rendern und prüfen:** Beat-/Phrasenversatz, mitten im Wort abgeschnittene Vocals, doppelte Basslinien, Pegelsprünge, Clipping, Stille und Stretch-Artefakte. Schlechte/unsichere Übergänge markieren, manuell korrigierbar halten; „Agent sagt gut“ ist kein akustischer Nachweis.
6. **Erst danach komplettes Set rendern:** Timeline und Automationskurven versioniert speichern; Nutzer kann Reihenfolge und jeden Übergang tauschen. Ergebnis ist ein vorbereiteter, gerenderter Mix; spontanes Reagieren auf eine Tanzfläche ist eine andere Aufgabe.

## Bestätigte Korrekturen und Beatport-Metadaten

Nutzer-Constraint: Widersprüchliche BPM-/Tonartwerte müssen Menschen korrigieren können. Importierte Tags aus Dateien bzw. einer legitimen Kataloganbindung zuerst lesen und die Herkunft speichern. Serato bestätigt BPM-/Tonartwerte aus dem Beatport-Katalog und mögliche Abweichungen zur eigenen Analyse. [Beatport Streaming FAQ](https://support.serato.com/hc/en-us/articles/360001929056-Beatport-Streaming-FAQ). Beatport-Katalogwerte können eine zusätzliche Quelle sein, ersetzen aber weder Grid/Downbeats noch die Phrasenanalyse. Eine generelle Garantie, dass jede gekaufte Audiodatei in jedem Format diese Tags enthält, ist hier nicht nachgewiesen.

Manuell bestätigte BPM-/Tonartwerte als gesperrtes Override speichern und bei erneuter KI-Analyse nicht überschreiben. Abweichende Schätzungen bleiben daneben sichtbar, etwa „Import 123 BPM / Analyse 125 BPM“. Vor automatischem Übergang nur die freigegebene Quelle verwenden. Key-Notation normalisieren, Originalwert erhalten. Ein pauschaler BPM-Wert korrigiert keinen falschen ersten Downbeat oder ein driftendes Grid.

## Sinnvoller erster Qualitätsnachweis

Mit einem vom Nutzer gewählten, stilistisch passenden 20-Track-Paket alle 19 Übergänge erstellen und blind mit einem einfachen Equal-Power-Crossfade sowie einigen manuell gestalteten Übergängen vergleichen. Kriterien: Timing, Gesang, Bass, Energie, technische Fehler und musikalische Präferenz. Keine Prozentzahl zur „DJ-Qualität“ oder Fertigstellung ohne diesen Test behaupten.

Nicht geprüft: eigener Prototyp mit 20 Tracks, Hörqualität, reale Laufzeit/Kosten oder kommerzielle Freigabe aller Abhängigkeiten. Keine Appänderung, Installation, GPU-Aufträge oder Veröffentlichung durchgeführt.
