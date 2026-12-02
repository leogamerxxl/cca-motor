function p = parametri_tractiune()
% Date de proiect (vehiculul mediu) și ipoteze electrice separate de fișa YM720.
P = parametri_simulink();
s = P.S; d = P.D;
p.N = s.mot.numar_motoare;
p.Ns = s.B.Ns; p.Np = s.B.Np; p.Ah = s.B.Cap_Ah;
p.Umin = s.B.U_min; p.Unom = s.B.U_nom; p.Umax = s.B.U_max;
p.Rpack = s.cel.R_dc_mOhm*1e-3*p.Ns/p.Np;
p.Idis = min(s.cel.I_max_cont*p.Np, d.I_bat_max);
p.Ichg = 25*p.Np; % P50B, fișa v1.1, curent maxim de încărcare, cu supraveghere termică
curve = s.cv.incarcator.curba_descarcare_02C;
q = curve.Q_mAh(:)'; v = curve.U_V(:)';
% Curba măsurată sub sarcină de 0,2C, corectată cu I*R la 23 °C.
p.soc = fliplr(1-q/q(end));
p.ocv = fliplr(v + 0.2*s.cel.Cap_Ah*s.cel.R_dc_mOhm*1e-3)*p.Ns;
p.ocv([1 end]) = [p.Umin p.Umax];
p.soc0 = 0.5;
p.chargeBus=P.C.U_dc; p.chargeCC=P.C.I_CC; p.chargeCV=P.C.U_CV;
p.chargeCut=P.C.I_taiere; p.chargeL=P.C.L; p.chargeFreq=s.cv.incarcator.f_s_max_Hz;
p.chargeSOC=s.cv.incarcator.SOC_initial;
p.bus = d.U_dc; p.nleg = d.N_faze; p.Ldc = d.L; p.Cdc = d.C;
p.fdc = d.f_s; p.finv = s.cv.chopper.f_pwm_Hz;
p.Ron = s.cv.dcdc.modul.R_DS_on_cald_mOhm*1e-3;
p.Jrot = s.ip.J_rotor_kgm2; p.r = s.C2.r; p.gear = s.ip.k_rd;
p.Jveh = s.V.M*(p.r/p.gear)^2;
p.roll = p.N*P.veh.a0; p.drag = p.N*P.veh.a2;
p.Trated = s.mot.M_n_Nm; p.Tpeak = s.mot.M_max_Nm;
p.Tdrive = min(p.Tpeak,P.T.Mm_max_nec);
p.Tregen = min(p.Tdrive,P.T.T_rec_max);
p.Pdrive = min(P.T.P_lim_motor,s.mot.P_max_kW*1000);
p.w50 = s.R3.V1*p.gear/p.r; p.ramp = s.R3.t1;
p.hold = 2; p.stop = 2*p.ramp + p.hold + s.ip.simulare.C_t_oprire;
% Ipoteze de identificat la banc; curenții dq sunt valori de vârf pe fază.
% Rs preluat ca ordin de mărime din ipotezele proiectului pentru Y750R.
% p, Ld=Lq și fluxul sunt ipoteze YM720; nu se importă Ra, La sau k ale MCC.
p.pp = 10; p.Rs = 0.025; p.Ld = 65e-6; p.Lq = 65e-6; p.psi = 0.070;
p.Kt = 1.5*p.pp*p.psi;
p.Ts = 1e-6; p.Ti = 1/p.finv; p.Tdc = 1/p.fdc;
p.wi = 2*pi*500; p.wdc = 2*pi*1000; p.wbus = 2*pi*50;
p.ww = s.ip.simulare.C_wn_viteza;
assert(all(diff(p.soc)>0) && all(diff(p.ocv)>0) && p.nleg==4);
end
