function tx = interp_timp(t, v, vx)
%INTERP_TIMP Momentul la care mărimea v (crescătoare) atinge prima dată valoarea vx (interpolare liniară).
%   NaN dacă vx nu este atinsă sau este depășită chiar din primul eșantion.
k = find(v >= vx, 1);
if isempty(k) || k == 1
    tx = NaN;
else
    tx = t(k-1) + (vx - v(k-1)) * (t(k) - t(k-1)) / (v(k) - v(k-1));
end
end
