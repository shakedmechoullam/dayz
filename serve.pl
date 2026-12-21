#!/usr/bin/perl
# Tiny local web server for Dayz (uses only the Perl that ships with macOS).
# Run:  perl serve.pl   then open http://localhost:8080
use strict;
use warnings;
use HTTP::Daemon;
use HTTP::Status;
use File::Basename qw(dirname);
use Cwd qw(abs_path);

my $root = dirname(abs_path($0));
my $port = $ARGV[0] || 8080;
my %types = (
  html => 'text/html; charset=utf-8', css => 'text/css; charset=utf-8', js => 'text/javascript; charset=utf-8',
  json => 'application/json; charset=utf-8', svg => 'image/svg+xml', png => 'image/png', ico => 'image/x-icon',
  md => 'text/markdown; charset=utf-8',
);

my $d = HTTP::Daemon->new(LocalAddr => '127.0.0.1', LocalPort => $port, ReuseAddr => 1)
  or die "Could not start on port $port: $!\n";
print "Dayz is running at http://localhost:$port  (Ctrl+C to stop)\n";

while (my $c = $d->accept) {
  $c->timeout(3);
  # one request per connection, so a browser keeping a connection open cannot block others
  if (my $r = $c->get_request) {
    $c->force_last_request;
    my $path = $r->uri->path;
    $path =~ s/%([0-9A-Fa-f]{2})/chr(hex($1))/eg;
    $path = '/index.html' if $path eq '/';
    if ($path =~ /\.\./ || $path !~ m{^/[\w\-./]+$}) { $c->send_error(RC_FORBIDDEN); $c->close; next; }
    my $file = "$root$path";
    if (-f $file) {
      my ($ext) = $file =~ /\.(\w+)$/;
      open(my $fh, '<:raw', $file) or do { $c->send_error(RC_INTERNAL_SERVER_ERROR); $c->close; next; };
      local $/; my $body = <$fh>; close $fh;
      my $res = HTTP::Response->new(200);
      $res->header('Content-Type' => $types{lc($ext // '')} // 'application/octet-stream');
      $res->header('Cache-Control' => 'no-cache');
      $res->content($body);
      $c->send_response($res);
    } else {
      $c->send_error(RC_NOT_FOUND);
    }
  }
  $c->close;
}
