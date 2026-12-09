function [dI_pp, dI_rms] = ondulatie_invertor(U_dc, L, f_pwm, V, n_unghi)
%ONDULATIE_INVERTOR Ondulația curentului de fază a invertorului trifazat (estimare pe perioada de comutație).
%   [dI_pp, dI_rms] = ondulatie_invertor(U_dc, L, f_pwm, V, n_unghi)
%   V – amplitudinea tensiunii de fază (vârf) cerute, L – inductanța de fază (L_d = L_q), n_unghi – numărul de
%   unghiuri electrice pe o perioadă la care se face calculul.
%   Modulație sinusoidală cu injecție min-max (echivalentă cu SVPWM), purtătoare triunghiulară simetrică
%   c(t) = 1 - |2t/T - 1|: brațul x este conectat la +U_dc cât timp d_x > c(t), cu
%     d_x = 1/2 + (v_x + v_0)/U_dc,   v_0 = -(max(v) + min(v))/2.
%   Pe o perioadă T = 1/f_pwm factorii de umplere sunt constanți. Tensiunea fazei a față de neutrul motorului este
%   u_a = U_dc*(s_a - (s_a + s_b + s_c)/3); media ei pe perioadă este U_dc*(d_a - (d_a + d_b + d_c)/3) și acoperă
%   t.e.m. și căderea pe R_s. Abaterea de la medie trece numai prin inductanță:
%     L di/dt = u_a - media(u_a)   =>   i(t) liniar pe porțiuni (R_s și variația t.e.m. pe o perioadă sunt neglijate).
%   dI_pp – cea mai mare ondulație vârf-vârf pe perioada electrică, dI_rms – valoarea efectivă a ondulației
%   (media pe perioada electrică a pătratelor, fiecare perioadă de comutație cu media ei scăzută).

T = 1 / f_pwm;
dI_pp = 0;  ms = 0;
for k = 0:n_unghi - 1
    th = 2 * pi * k / n_unghi;
    v = V * cos(th - [0, 2*pi/3, 4*pi/3]);
    v0 = -(max(v) + min(v)) / 2;
    d = 0.5 + (v + v0) / U_dc;
    tb = sort([0, d * T / 2, T - d * T / 2, T]);
    dm = (d(1) + d(2) + d(3)) / 3;
    i = 0;  imin = 0;  imax = 0;  s1 = 0;  s2 = 0;
    for j = 1:numel(tb) - 1
        h = tb(j + 1) - tb(j);
        if h <= 0, continue; end
        tm = (tb(j) + tb(j + 1)) / 2;
        c = 1 - abs(2 * tm / T - 1);
        s = double(d > c);
        u = U_dc * ((s(1) - (s(1) + s(2) + s(3)) / 3) - (d(1) - dm));
        i2 = i + u * h / L;
        s1 = s1 + h * (i + i2) / 2;
        s2 = s2 + h * (i^2 + i * i2 + i2^2) / 3;
        i = i2;
        imin = min(imin, i);  imax = max(imax, i);
    end
    dI_pp = max(dI_pp, imax - imin);
    ms = ms + (s2 / T - (s1 / T)^2);
end
dI_rms = sqrt(ms / n_unghi);
end
