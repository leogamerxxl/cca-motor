function verifica_tractiune
load_system('ee_lib');load_system('fl_lib');load_system('nesl_utility');
new_system('cca_ports');
libs={'ee_lib','fl_lib','nesl_utility'};
names={'PMSM','Battery (Table-Based)','Half-Bridge (Ideal, Switching)','Converter (Three-Phase)', ...
 'Current Sensor (Three-Phase)','Ideal Rotational Motion Sensor','Capacitor','Ideal Torque Source', ...
 'Voltage Sensor','Current Sensor','Ideal Semiconductor Switch','Simulink-PS Converter','Inertia'};
n=0;
for lib=libs
 hits=find_system(lib{1},'LookUnderMasks','all','FollowLinks','on','Type','Block');
 for k=1:numel(hits)
   nm=regexprep(get_param(hits{k},'Name'),'\s+',' ');
   if ~ismember(nm,names),continue; end
   n=n+1; h=add_block(hits{k},sprintf('cca_ports/B%d',n));
   if strcmp(nm,'Battery (Table-Based)'),set_param(h,'SOC_port','simscape.enum.tablebattery.enable.yes');end
   if strcmp(nm,'PMSM'),set_param(h,'zero_sequence','ee.enum.park.zerosequence.exclude');end
   m=get_param(h,'ObjectParameters'); f=fieldnames(m); f=f(~cellfun('isempty',regexpi(f,'tag|maskdisplay|componentpath|variant|modelingoption')));
   fprintf('BLOCK %s\n',nm);
   for j=1:numel(f),v=get_param(h,f{j}); if ischar(v) && numel(v)<1500,fprintf('%s=%s\n',f{j},v);end,end
   ph=get_param(h,'PortHandles');for t={'LConn','RConn'}
    for pt=ph.(t{1})
      if k==1,disp(fieldnames(get_param(pt,'ObjectParameters')));end
      for pr={'ConnectionType','PortType','Position'}
       try,v=get_param(pt,pr{1});disp(v);catch,end
      end
    end
   end
 end
end
open_system('cca_ports'); Simulink.BlockDiagram.arrangeSystem('cca_ports');
print('-scca_ports','-dsvg','rezultate/pmsm_porturi.svg');
end
