## Local room makeover on Windows

From the folder containing this file, use Python 3.10 and run the following once. This installs local inference libraries and downloads the official Stability AI SD-Turbo weights (about 2.6 GB plus dependencies). Review the model license at https://huggingface.co/stabilityai/sd-turbo before redistribution. Keep weights out of Git.

    python run_roomly.py --setup

For subsequent sessions run the following.

    python run_roomly.py

Open http://127.0.0.1:5082/ and choose **Use a room or furniture photo**. Select **Whole room**, upload a room photo, choose a palette and select **Generate free makeover**. Start with Subtle. The Creative option gives the model more freedom to change furniture and openings. Use the slider to compare, then save the resulting PNG.

The model runs on CPU. Initial loading may take longer. Local inference reads cached model files in %LOCALAPPDATA%/Roomly/sd-turbo and keeps the pipeline in memory until Flask exits. Photos are processed in memory and are never sent to a hosted image service. The rest of the web UI still uses online assets, including Three.js and the detection model. Live Server alone cannot run inference.

The makeover is an image-to-image style concept. A single perspective photo does not provide reliable room measurements. Use the measured 3D planner for layout and clearance checks. The generated image can change objects or room geometry and does not enforce the Python layout solver's constraints.
