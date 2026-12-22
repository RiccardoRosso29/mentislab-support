# Imbottiti piccoli (modello nostro)

Sedute, schienale, pouf tondo e quadrato, cuscino spesso (panche, divani da esterno, lettini) e cuscino da appoggio.
Come il divano: tessuto simulato in Blender da riga di comando, nessun file scaricato. In una cartella di lavoro vuota:

    export PYTHONPATH=../sofa
    python ../sofa/sim.py pad pad.npz pr=9 smax=.05 res=.0115 corner=.05 f=36 q=6
    python ../sofa/sim.py disc disc.npz pr=9 smax=.05 res=.0115 f=36 q=6
    python ../sofa/sim.py chairback chairback.npz pr=9 smax=.05 res=.0115 corner=.05 f=36 q=6
    python ../sofa/sim.py cube cube.npz pr=7 smax=.05 res=.0135 corner=.05 f=36 q=6
    python ../sofa/sim.py drum drum.npz pr=7 smax=.05 res=.0135 f=36 q=6
    python ../sofa/sim.py floor floor.npz pr=8 smax=.055 res=.0135 corner=.045 f=36 q=6
    python ../sofa/sim.py pillow pillow.npz pr=12 smax=.05 smin=0 ben=.12 res=.0125 corner=.02 mass=.003 f=36 q=6
    python kit.py          # -> out/, da copiare in src/assets/models/seat/

Nell'app basta che un pezzo dichiari `kit: 'pad'` (o un altro nome): `src/model3d/seatKit.ts` monta il tessuto al suo posto.
