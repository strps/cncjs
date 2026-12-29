# Operating system setup for a CNC router computer

Use this guide to prepare a dedicated computer that runs CNCjs and connects to a CNC router over USB.
The commands are for Lubuntu.
The FluidNC section applies only to routers with a FluidNC controller.

The controller board generates the motion signals.
Thus, the computer does not need a real-time operating system.
It must stay on, stay awake, and keep the USB connection open during a job.

> **Warning:** Install a physical emergency stop that removes power from the spindle and the motors.
> Do not use the stop controls in CNCjs as an emergency stop.

## Recommended setup

| Item | Recommendation |
| :--- | :------------- |
| Operating system | Lubuntu 26.04 LTS, 64-bit |
| Node.js | 24.22.1 or a later 24.x version |
| CNCjs | Global npm installation, separate from a development checkout |
| Startup | systemd user service |
| Controller connection | USB |
| Network access | Local computer only, unless you need remote access |

Lubuntu uses the LXQt desktop, which is suitable for computers with little memory.
Lubuntu LTS releases receive updates for three years.
Lubuntu 26.04 LTS receives updates until April 2029.
Do not use an interim release, such as 24.10. Interim releases receive updates for only nine months.

## 1. Install the operating system

1. Copy your G-code files, `~/.cncrc`, and other files that you need to a different computer or drive.
2. Download Lubuntu 26.04 LTS from [lubuntu.me](https://lubuntu.me/).
3. Install Lubuntu. A clean installation erases the disk.
4. Install all updates:

   ```sh
   sudo apt update
   sudo apt full-upgrade
   ```

5. Restart the computer.

## 2. Prevent interruptions

1. Disable sleep and hibernation:

   ```sh
   sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
   ```

2. If you do not use a mobile broadband modem, disable ModemManager. ModemManager can probe USB serial devices.

   ```sh
   sudo systemctl disable --now ModemManager
   ```

3. Check that automatic updates do not restart the computer:

   ```sh
   apt-config dump Unattended-Upgrade::Automatic-Reboot
   ```

   If the result is `"true"`, set the value to `"false"` in `/etc/apt/apt.conf.d/50unattended-upgrades`.
   Install updates and restart the computer only when no job is in progress.

## 3. Install CNCjs

1. Install Node.js 24. Refer to [Node.js Installation](../README.md#nodejs-installation).
2. Install CNCjs as a normal user. Do not use `sudo`.

   ```sh
   npm install -g cncjs
   ```

3. Give your user access to serial ports:

   ```sh
   sudo usermod -aG dialout "$USER"
   ```

4. Restart the computer to apply the group change.

## 4. Start CNCjs automatically

If you already have a `cncjs.service` file, make a copy of it first. Step 2 replaces the file.

1. Create the service directory:

   ```sh
   mkdir -p ~/.config/systemd/user
   ```

2. Create the service file. The shell writes the correct Node.js and CNCjs paths into the file.

   ```sh
   cat > ~/.config/systemd/user/cncjs.service <<UNIT
   [Unit]
   Description=CNCjs

   [Service]
   ExecStart=$(command -v node) $(command -v cncjs) --host 127.0.0.1 --port 8000
   Restart=always
   RestartSec=5

   [Install]
   WantedBy=default.target
   UNIT
   ```

3. Start the service, and enable it at login:

   ```sh
   systemctl --user daemon-reload
   systemctl --user enable cncjs
   systemctl --user restart cncjs
   ```

4. Let the service start at boot, before you log in:

   ```sh
   sudo loginctl enable-linger "$USER"
   ```

5. Open `http://localhost:8000` in a browser on the same computer.

If you use nvm and change the Node.js version, install CNCjs again for that version. Then do steps 2 and 3 again.

To read the service log, run:

```sh
journalctl --user -u cncjs -f
```

### Remote access

The address `127.0.0.1` blocks access from other computers.
If you need access from a different device on your network:

1. In CNCjs, open **Settings** > **User Accounts** and create a user account.
2. In the service file, replace `--host 127.0.0.1` with `--host 0.0.0.0`.
3. Do step 3 of the previous section again.

Do not make CNCjs available from the internet.

## 5. Connect a FluidNC controller

1. Connect the controller to the computer with a short, shielded USB cable. Keep the cable away from the spindle and VFD cables.
2. Check that Linux finds the serial port:

   ```sh
   ls /dev/ttyUSB* /dev/ttyACM*
   ```

   One of the two patterns can give a "No such file or directory" message. This is normal if the other pattern shows a port.

3. In the CNCjs Connection widget, select **Grbl**.
4. Select the serial port and a baud rate of **115200**.
5. Click **Open**.

Change the machine settings in the FluidNC `config.yaml` file.

### RS485 spindle

FluidNC controls an RS485 spindle. CNCjs only sends the G-code commands, such as `M3`, `M5`, and `S`.

1. In `config.yaml`, set the spindle type for your VFD and the RS485 pins for your controller board. Refer to the [FluidNC wiki](http://wiki.fluidnc.com/).
2. Set the VFD to accept run and speed commands from RS485.
3. Set the same baud rate, parity, and Modbus address in the VFD and in `config.yaml`.
4. Use a shielded twisted-pair cable. Keep it away from the spindle power cable.

## 6. Test before the first job

1. Remove the tool from the spindle.
2. Make sure that the emergency stop removes power from the spindle and the motors.
3. Home the machine, if it has limit switches. Then jog each axis a short distance and check the direction.
4. Send `M3` with a speed in the safe range of your spindle, such as `M3 S6000`. Check the direction and the speed.
5. Send `M5`. Check that the spindle stops.
6. Run a G-code program above the workpiece, with no tool and with the spindle off. Check that the connection stays open for the full program.

## Troubleshooting

| Problem | Check |
| :------ | :---- |
| No serial port is available | Use a USB cable that carries data. Disconnect and connect the cable. Then run `sudo dmesg \| tail`. |
| Permission is denied on the serial port | Run `groups`. If `dialout` is not in the list, do step 3 of section 3 again and restart the computer. |
| The connection closes during a job | Check the cable, the grounding, and the distance from the VFD cables. |
| CNCjs does not start | Run `systemctl --user status cncjs`. Check that the paths in `ExecStart` exist. |
| The spindle does not respond | Check the VFD settings. Then remove the power and exchange the RS485 A and B wires. Some manufacturers use opposite labels. |
