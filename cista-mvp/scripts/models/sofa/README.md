# Divano (modello nostro)

Modellato con Blender da riga di comando (`pip install bpy numpy scipy pillow`, Python 3.13), senza file scaricati.
Si lancia in una cartella di lavoro vuota (i file intermedi restano lì), con `D` = questa cartella:

    export PYTHONPATH=$D
    python $D/sim.py seat seat.npz pr=30 smax=.08 ten=60 ben=.15 res=.0115 f=36 mass=.003 q=6
    python $D/sim.py back back.npz pr=20 smax=.09 ben=.15 res=.0105 mass=.003 f=40 q=6
    python $D/sim.py arm arm.npz pr=40 smax=.035 ben=.3 res=.0125 corner=.05 mass=.003 f=40 q=6
    python $D/build.py                # assembla la versione ad alta definizione: hi.blend
    python $D/sim.py slim slim.npz pr=40 smax=.035 ben=.3 res=.0125 corner=.035 mass=.003 f=40 q=6
    python $D/sim.py round round.npz pr=25 smax=.05 ben=.2 res=.0125 corner=.03 mass=.003 f=40 q=6
    python $D/sim.py pillow pillow.npz pr=12 smax=.05 smin=0 ben=.12 res=.0105 corner=.02 mass=.003 f=40 q=6
    python $D/kit.py                  # il kit a pezzi, leggero, con rilievo e ombre: out/ -> src/assets/models/sofa/
    python $D/beauty.py hi.blend $PWD/foto.png hero 48 walnut_veneer 1700   # foto in studio (hero, front, close, rear, leg)

- `sim.py`: fodera a scatola gonfiata con la simulazione del tessuto; le cuciture tirano e fanno le grinze.
- `shape.py`: dalla fodera gonfia al cuscino in schiuma (contorno dritto, centro quasi piatto, grinze ai bordi).
- `kit.py`: un esemplare di ogni pezzo (sedute, schienali, tre braccioli, tre piedini, telaio, cuscino). Nell'app li monta `src/model3d/sofaKit.ts`.
