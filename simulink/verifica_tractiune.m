function verifica_tractiune
libs={'ee_lib','fl_lib','nesl_utility'};
names={'PMSM','Battery (Table-Based)','Half-Bridge (Ideal, Switching)','Converter (Three-Phase)', ...
 'Current Sensor (Three-Phase)','Current and Voltage Sensor (Three-Phase)','Phase Splitter', ...
 'Ideal Rotational Motion Sensor','Capacitor','Inductor','Ideal Torque Source','Voltage Sensor', ...
 'Current Sensor','Ideal Semiconductor Switch','Diode','Simulink-PS Converter','Solver Configuration'};
for lib=libs
 load_system(lib{1});
 hits=find_system(lib{1},'LookUnderMasks','all','FollowLinks','on','Type','Block');
 for k=1:numel(hits)
   h=hits{k}; nm=regexprep(get_param(h,'Name'),'\s+',' ');
   if ~ismember(nm,names),continue; end
   fprintf('BLOCK %s\n',regexprep(h,'\s+',' '));
   dp=fieldnames(get_param(h,'DialogParameters'));
   for j=1:numel(dp)
     if ~endsWith(dp{j},{'_unit','_conf','_specify','_priority','_nominal_value','_nominal_unit','_nominal_specify'})
       v=get_param(h,dp{j}); if ischar(v) && numel(v)<200, fprintf('%s=%s ',dp{j},v); end
     end
   end
   fprintf('\n');
   ph=get_param(h,'PortHandles'); for tag={'LConn','RConn'}
      for pt=ph.(tag{1}),fprintf(' %s(%d)=%s',tag{1},get_param(pt,'PortNumber'),get_param(pt,'Name'));end
   end
   fprintf('\n');
 end
end
end
