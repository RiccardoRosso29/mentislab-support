# Letto (modello nostro)

Come il divano (`../sofa/README.md`): Blender da riga di comando, simulazione del tessuto, nessun file scaricato.
Si lancia in una cartella di lavoro vuota:

    python sim.py duvet.npz drop=.10 res=.026 f=40 pr=3.5 smin=-.1 smax=.05 ben=.05 com=2
    PYTHONPATH=../sofa python ../sofa/sim.py bedpillow bedpillow.npz pr=12 smax=.05 smin=0 ben=.12 res=.0125 corner=.02 mass=.003 f=36 q=6
    python kit.py          # il kit leggero -> src/assets/models/bed/

Nell'app i pezzi li monta `src/model3d/bedKit.ts`: struttura, testiera e piedini restano geometrie su misura.
