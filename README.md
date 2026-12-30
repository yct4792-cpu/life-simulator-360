# Life Simulator 360 · 人生模拟器

A phone-first 3D life simulation: childhood, school, university, work, home, business, family and retirement in the
fictional city of Harmony Bay. Chinese / English. Everything runs in the browser; the save stays on the device.

The files at the root are the installable web app, served as they are.

## Put it online (GitHub Pages)
Settings > General > Change visibility > Public, then Settings > Pages > Deploy from a branch > `main` / `(root)`.

## Change it
Edit `source/`, then run:

    cd source
    python3 -I tools/people_data.py
    python3 -I tools/build.py        # needs Pillow
    cp -r app/. ..

`node tools/sim.js 400` plays hundreds of lives and reports anything broken.

## What is simplified
Tax, EPF, SOCSO, loans, insurance, investment returns and business numbers are game numbers, not advice.
Children are scaled-down adult models. Traffic follows fixed loops. There is no recorded speech.

## Licences
People and movements: Microsoft Rocketbox (MIT). 3D: three.js r149 (MIT). See `data/LICENSES.txt`.
