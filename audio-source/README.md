# Fontes dos bancos de som

Os WAV em `public/audio/` são saída do simulador físico nativo, não gravações. O notebook só reproduz esses arquivos; não compila nem instala o simulador.

Gerador: https://github.com/Vangardo/engine-sim-unity-audio, revisão `77080ca72765e72123038b916af9950e29793728`, MIT. Runtime: https://github.com/ange-yaghi/engine-sim, revisão `85f7c3b959a908ed5232ede4f1a4ac7eafe6b630`, MIT. Compilado localmente com GCC 14 / CMake 4 / Flex 2.6 / Bison 3.8, usando `linux-generator.patch` (portabilidade de C++, includes e linkage, sem mudar a acústica). Dependências Piranha e simple-2d-constraint-solver de Ange Yaghi, MIT; textos em `licenses/`.

Presets incluídos aqui adaptam apenas os de Ange Yaghi no upstream MIT, sem os presets comunitários do Vangardo. I4: `assets/engines/atg-video-1/04_hayabusa.mr`; V12: `assets/engines/atg-video-2/12_ferrari_412_t2.mr`. Mudanças: dimensões, cilindrada, limite, partida, admissão, ordem/fases, V12 de 75° para 60° e escape. Não são reprodução dos veículos citados nos nomes dos arquivos originais. Turbos do modelo V12 são representação visual; o preset acústico é aspirado e a física da aplicação usa curva aproximada de torque.

As respostas ao impulso `*-ir.wav` são filtros analíticos próprios (MIT EngineLab): impulso com decaimento, reflexões curtas e cauda determinística; nenhuma gravação da biblioteca upstream foi redistribuída. Caminho absoluto nos presets é substituído pelo caminho local na reprodução.

O mixer adapta o padrão de loops simultâneos e matriz RPM/carga de `VinZu17/Engine-Sound-Simulator/src/audio/EngineSound.ts`, revisão `b10780a3c99ea4054e7e7158933dd133460fdca9`, MIT. Interpolação normalizada, pitch por razão RPM e fades acrescentados no EngineLab. O oscilador anterior está preservado apenas para a comparação antes/depois.

Experimento de referência adicional: `reference/VinZuSynthEngine.ts` é cópia original do SynthEngine do VinZu17 (MIT, revisão acima), usada só pelo gerador comparativo, nunca importada pela aplicação. `*-vinzu-upstream-referencia.wav` permite comparar o candidato upstream com os bancos nativos na mesma trajetória de aceleração. A escolha do nativo foi técnica (presets, combustão/fluxos/escape e bancos por carga), não um julgamento por escuta do agente.

Reprodução dos bancos em Linux: `bash audio-source/generate-banks.sh /caminho/para/pasta/limpa`. Não rodar esse processo no notebook da feira; os WAV prontos já acompanham o ZIP. Comandos originais usaram estabilização I4 1,5 s / V12 1,6 s e captura 2,6 s. O script usa 1,6 s para ambos; seleção determinística de costura pode produzir bytes diferentes com outra plataforma/compilador. Os arquivos versionados são a referência testada.
