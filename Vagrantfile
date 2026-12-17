# -*- mode: ruby -*-
# vi: set ft=ruby :

Vagrant.configure("2") do |config|
  config.vm.box = "bento/ubuntu-24.04"
  config.vm.hostname = "veyno"
  # VirtualBox under Windows WSL2/Hyper-V can boot slower than the 300s default
  config.vm.boot_timeout = 600

  # Static host-only IP matching .env.example (ALLOWED_HOSTS / CORS_ALLOWED_ORIGINS)
  config.vm.network "private_network", ip: "192.168.56.10"
  # Fallback port forward in case host-only networking is blocked on the host
  config.vm.network "forwarded_port", guest: 80, host: 8080, auto_correct: true

  # Mount the repository directly at /opt/veyno
  config.vm.synced_folder ".", "/vagrant", disabled: true
  config.vm.synced_folder ".", "/opt/veyno",
    owner: "vagrant",
    group: "vagrant",
    mount_options: ["dmode=755,fmode=644"]

  config.vm.provider "virtualbox" do |vb|
    vb.name = "veyno-vm"
    vb.cpus = 2
    vb.memory = 4096
  end

  config.vm.provision "shell", path: "infra/provision.sh"
end
